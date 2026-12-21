import { BAND_FLOOR, sapToBand } from "./bands";
import type { PropertySnapshot, Recommendation } from "./epc";
import { EVIDENCE } from "./evidence";
import { getMeasure, type MeasureDef, type MeasureId } from "./measures";
import { type CostRange, midpoint } from "./money";
import {
  type Candidate,
  type CostTriple,
  evaluatePlan,
  type FixedCost,
  type OptimiseInput,
  type OptimiseResult,
  optimise,
  type PlanOption,
} from "./optimise";
import {
  assessCompliance,
  type ComplianceAssessment,
  type CostCap,
  costCap,
  daysBetween,
  EXEMPTIONS,
  type ExemptionInfo,
  formatLongDate,
  RULES,
} from "./rules";
import upliftSlopes from "./uplift-slopes.json" with { type: "json" };

const SLOPES: Readonly<Record<string, number>> = upliftSlopes.slopes;

/**
 * Uncertainty settings. The reassessment SD was checked against repeat EPCs of unchanged
 * homes in the register (docs/DATA_REPORT.md): all 404 strict pairs give SD(diff)/√2 = 3.1,
 * consistent with 3. The register can't isolate pure assessor noise (about 58% of repeats
 * are exact re-lodgements), so 3 is kept as a round, slightly cautious value.
 */
export const UNCERTAINTY = {
  provenance: "register-checked" as "provisional" | "register-checked",
  evidence: "checked against 404 repeat EPCs of unchanged homes (2025–26)",
  /** SD of a fresh assessment around the modelled rating (SAP points). */
  assessmentSd: 3,
  /** Rounding of the cumulative ratings printed on the certificate. */
  inSequenceSd: 0.5,
  /** Measures used out of the certificate's order: max(min, fraction × uplift). */
  outOfSequenceMinSd: 0.75,
  outOfSequenceFraction: 0.2,
  /**
   * Share of each measure's diminishing-returns slope (uplift-slopes.json) applied to
   * steps used out of the certificate's order. The slopes compare different homes, so they
   * overstate what skipping a step does within one home. In the backtest on real
   * before/after EPCs (out-of-order heating upgrades, n = 28; docs/DATA_REPORT.md
   * section 5), mean error (actual − forecast) was +1.5 with no shift, 0.0 at 0.25 and
   * −1.4 at 0.5. Over-promising is the costly mistake for a compliance tool, so 0.25:
   * unbiased, and most of the error reduction (MAE 6.0 → 5.3).
   */
  outOfSequenceSlopeFactor: 0.25,
};

export const DEFAULT_CONFIDENCE = 0.8;
export const SAFER_CONFIDENCE = 0.95;

export interface PlannerOptions {
  today: string;
  propertyValueGbp?: number | null;
  spentSinceOct2025Gbp?: number;
  /** Certificate steps the landlord does not want (by sequence). */
  excludedSequences?: readonly number[];
  /** Certificate steps already done since the EPC was lodged (by sequence). */
  completedSequences?: readonly number[];
  /** Landlord's own quotes, by sequence. */
  costOverrides?: Readonly<Record<number, CostRange>>;
  confidence?: number;
  /** Apply the Boiler Upgrade Scheme grant to heat pumps (default true). */
  useBoilerUpgradeScheme?: boolean;
}

export type CostSource = "quote" | "certificate" | "estimate";

export interface MeasureLine {
  id: string;
  sequence: number;
  measureId: MeasureId;
  title: string;
  blurb: string;
  uplift: number | null;
  cost: CostRange;
  costSource: CostSource;
  /** SAP points per £1,000 at the midpoint cost (higher is better value). */
  pointsPerThousand: number | null;
  countsTowardCap: boolean;
  nonCapGrant: number;
  status: "candidate" | "excluded" | "completed" | "no-rating";
  disruption: MeasureDef["disruption"];
  consents: MeasureDef["commonConsents"];
  notes: string[];
}

export interface PlanOptionView extends PlanOption {
  bandExpected: ReturnType<typeof sapToBand>;
  measureIds: string[];
}

/**
 * Where a plan's cap-counted cost range sits against the cap left. The planner itself
 * judges a plan by its mid estimate (`withinCap`); this says how firm that judgement is.
 */
export type CapFit = "fits" | "fits-at-mid" | "over-at-mid" | "over";

export function capFit(counted: CostTriple, capRemaining: number): CapFit {
  if (counted.high <= capRemaining) return "fits";
  if (counted.mid <= capRemaining) return "fits-at-mid";
  if (counted.low <= capRemaining) return "over-at-mid";
  return "over";
}

export const CAP_FIT_TEXT: Readonly<Record<CapFit, string>> = {
  fits: "This plan fits within it",
  "fits-at-mid": "Fits at the middle estimate, but the top of the range goes over",
  "over-at-mid": "Goes over at the middle estimate; fits only if costs come in low",
  over: "This plan goes over it",
};

export type Route =
  | "already-compliant"
  | "works-within-cap"
  | "works-exceed-cap"
  | "unreachable"
  | "no-recommendations";

export interface ExemptionHint {
  exemption: ExemptionInfo;
  reason: string;
}

export interface PlanResult {
  snapshot: PropertySnapshot;
  compliance: ComplianceAssessment;
  cap: CostCap & { spentSinceOct2025: number; remaining: number };
  effectiveSap: number;
  measures: MeasureLine[];
  route: Route;
  cheapest: PlanOptionView | null;
  safer: PlanOptionView | null;
  bestWithinCap: PlanOptionView | null;
  maxProbability: number;
  confidence: number;
  exemptionHints: ExemptionHint[];
  warnings: string[];
  fixedCosts: FixedCost[];
  assumptions: string[];
  evaluatedPlans: number;
}

function costFor(
  rec: Recommendation,
  measure: MeasureDef,
  overrides: PlannerOptions["costOverrides"],
): { cost: CostRange; source: CostSource } {
  const override = overrides?.[rec.sequence];
  if (override && override.high >= override.low && override.low >= 0) {
    return { cost: override, source: "quote" };
  }
  if (rec.indicativeCost) return { cost: rec.indicativeCost, source: "certificate" };
  return { cost: measure.fallbackCost, source: "estimate" };
}

function toView(option: PlanOption | null): PlanOptionView | null {
  if (!option) return null;
  return {
    ...option,
    bandExpected: sapToBand(option.expectedSap),
    measureIds: option.candidateIds,
  };
}

function solarPvNote(): string | null {
  const pv = EVIDENCE.solarPv;
  if (!pv) return null;
  return (
    `In the EPC register, ${pv.homes} homes whose only recorded change was the recommended solar PV gained a median of ` +
    `${pv.medianActualUplift} points on their next EPC, against ${pv.medianCertificateUplift} on their certificate's step. ` +
    "This plan still uses your certificate's figure. An installer can give you a predicted rating for the system they quote."
  );
}

/** One line per certificate recommendation, with its cost, status and notes. */
export function measureLines(snapshot: PropertySnapshot, options: PlannerOptions): MeasureLine[] {
  const excluded = new Set(options.excludedSequences ?? []);
  const completed = new Set(options.completedSequences ?? []);
  const useBus = options.useBoilerUpgradeScheme ?? true;
  return snapshot.recommendations.map((rec) => {
    const measure = getMeasure(rec.measureId);
    const { cost, source } = costFor(rec, measure, options.costOverrides);
    const nonCapGrant =
      rec.measureId === "heat_pump" && useBus
        ? Math.min(RULES.boilerUpgradeSchemeGbp, cost.low)
        : 0;
    const uplift = rec.upliftInSequence;
    const notes: string[] = [];
    if (measure.fossilFuelHeating)
      notes.push("Fossil-fuel heating: spend does not count towards the cap.");
    if (nonCapGrant > 0) {
      notes.push(
        "Assumes the £7,500 Boiler Upgrade Scheme grant, which needs a valid EPC with no outstanding loft or cavity wall insulation recommendations.",
      );
    }
    if (source === "estimate") notes.push("No cost on your certificate; using a typical range.");
    if (uplift !== null && uplift <= 0)
      notes.push("Does not raise the rating on this certificate.");
    const pvNote = rec.measureId === "solar_pv" ? solarPvNote() : null;
    if (pvNote) notes.push(pvNote);
    const effectiveMid = Math.max(1, midpoint(cost) - nonCapGrant);
    let status: MeasureLine["status"] = "candidate";
    if (uplift === null) status = "no-rating";
    if (excluded.has(rec.sequence)) status = "excluded";
    if (completed.has(rec.sequence)) status = "completed";
    return {
      id: `rec-${rec.sequence}`,
      sequence: rec.sequence,
      measureId: rec.measureId,
      title: rec.title,
      blurb: measure.blurb,
      uplift,
      cost,
      costSource: source,
      pointsPerThousand: uplift !== null && uplift > 0 ? (uplift / effectiveMid) * 1000 : null,
      countsTowardCap: !measure.fossilFuelHeating,
      nonCapGrant,
      status,
      disruption: measure.disruption,
      consents: measure.commonConsents,
      notes,
    };
  });
}

/** Optimiser candidates: every line with a rating, completed works at no cost. */
export function planCandidates(
  snapshot: PropertySnapshot,
  lines: readonly MeasureLine[],
): Candidate[] {
  const bySequence = new Map(snapshot.recommendations.map((r) => [r.sequence, r]));
  return lines
    .filter((l) => (l.status === "candidate" || l.status === "completed") && l.uplift !== null)
    .map((l) => {
      const isDone = l.status === "completed";
      const uplift = l.uplift ?? 0;
      const rec = bySequence.get(l.sequence);
      const sapBefore =
        rec?.sapAfter !== null && rec?.sapAfter !== undefined ? rec.sapAfter - uplift : null;
      return {
        id: l.id,
        title: l.title,
        sequence: l.sequence,
        uplift,
        sapBefore,
        upliftSlope: SLOPES[l.measureId] ?? 0,
        upliftSdInSequence: UNCERTAINTY.inSequenceSd,
        upliftSdOutOfSequence: Math.max(
          UNCERTAINTY.outOfSequenceMinSd,
          UNCERTAINTY.outOfSequenceFraction * Math.abs(uplift),
        ),
        costLow: isDone ? 0 : l.cost.low,
        costHigh: isDone ? 0 : l.cost.high,
        capShare: isDone || !l.countsTowardCap ? 0 : 1,
        nonCapGrant: isDone ? 0 : l.nonCapGrant,
        exclusiveGroup: getMeasure(l.measureId).exclusiveGroup ?? null,
      };
    });
}

const FIXED_COSTS: readonly FixedCost[] = [
  {
    label: "New EPC after the works, to record the new rating",
    low: RULES.newEpcCostGbp.low,
    high: RULES.newEpcCostGbp.high,
    countsTowardCap: true,
  },
];

function optimiseInput(
  snapshot: PropertySnapshot,
  candidates: readonly Candidate[],
  confidence: number,
  capRemaining: number,
): OptimiseInput {
  return {
    currentSap: snapshot.sapCurrent,
    candidates,
    confidence,
    saferConfidence: Math.max(SAFER_CONFIDENCE, confidence),
    capRemaining,
    assessmentSd: UNCERTAINTY.assessmentSd,
    fixedCosts: FIXED_COSTS,
    slopeFactor: UNCERTAINTY.outOfSequenceSlopeFactor,
  };
}

/**
 * The planner's forecast for doing exactly these certificate steps (by sequence), as used
 * by the backtest against real before/after EPCs. `slopeFactor` is there for the backtest
 * to compare settings; the app always uses the default.
 */
export function forecastWorks(
  snapshot: PropertySnapshot,
  sequences: readonly number[],
  options: PlannerOptions,
  slopeFactor: number = UNCERTAINTY.outOfSequenceSlopeFactor,
): PlanOption {
  const wanted = new Set(sequences);
  const candidates = planCandidates(snapshot, measureLines(snapshot, options));
  const chosen = candidates.filter((c) => c.sequence !== null && wanted.has(c.sequence));
  const input = optimiseInput(
    snapshot,
    candidates,
    options.confidence ?? DEFAULT_CONFIDENCE,
    Number.POSITIVE_INFINITY,
  );
  return evaluatePlan({ ...input, slopeFactor }, chosen);
}

export function buildPlan(snapshot: PropertySnapshot, options: PlannerOptions): PlanResult {
  const confidence = options.confidence ?? DEFAULT_CONFIDENCE;
  const excluded = new Set(options.excludedSequences ?? []);
  const completed = new Set(options.completedSequences ?? []);
  const spent = Math.max(0, options.spentSinceOct2025Gbp ?? 0);
  const cap = costCap(options.propertyValueGbp);
  const remaining = Math.max(0, cap.capGbp - spent);
  const compliance = assessCompliance(snapshot, options.today);
  const warnings: string[] = [];
  const lines = measureLines(snapshot, options);

  if (lines.some((l) => l.status === "no-rating")) {
    warnings.push(
      "Some recommendations on this certificate have no rating figures, so they are left out of the plan.",
    );
  }
  if (!snapshot.methodology.isCurrentMethodology) {
    warnings.push(
      "This EPC was produced under an older methodology. A new assessment (RdSAP 10) can score the same home a few points differently, so treat the estimates with extra caution.",
    );
  }
  if (snapshot.lodgedOn && daysBetween(snapshot.lodgedOn, options.today) > 5 * 365) {
    warnings.push("This EPC is over five years old. Recommendations and costs may be out of date.");
  }

  const candidates = planCandidates(snapshot, lines);
  const input = optimiseInput(snapshot, candidates, confidence, remaining);
  const done = candidates.filter((c) => completed.has(c.sequence ?? -1));
  // Works already done, rated the same way as a plan (including any out-of-order shift).
  const effectiveSap = evaluatePlan(input, done).expectedSap;

  const alreadyC = snapshot.sapCurrent >= BAND_FLOOR.C;
  let result: OptimiseResult = {
    cheapest: null,
    safer: null,
    bestWithinCap: null,
    cheapestSingleCost: null,
    maxProbability: alreadyC ? 1 : 0,
    evaluated: 0,
  };
  if (!alreadyC && candidates.length > 0) {
    result = optimise({ ...input, required: new Set(done.map((c) => c.id)) });
  }

  let route: Route;
  if (alreadyC) route = "already-compliant";
  else if (candidates.length === 0) route = "no-recommendations";
  else if (result.cheapest === null) route = "unreachable";
  else if (result.cheapest.withinCap) route = "works-within-cap";
  else route = "works-exceed-cap";

  const hints: ExemptionHint[] = [];
  const exemption = (id: ExemptionInfo["id"]): ExemptionInfo => {
    const found = EXEMPTIONS.find((e) => e.id === id);
    if (!found) throw new Error(`Unknown exemption ${id}`);
    return found;
  };
  if (cap.basis === "property-value-adjustment") {
    hints.push({
      exemption: exemption("property-value-adjustment"),
      reason: `Your cap is £${cap.capGbp.toLocaleString("en-GB")} (10% of the value you entered).`,
    });
  }
  if (route === "works-exceed-cap" || route === "unreachable") {
    hints.push({
      exemption: exemption("cost-cap"),
      reason:
        "Reaching C is likely to cost more than the cap. You can spend up to the cap on the best-value measures, then register a cost cap exemption (valid 10 years).",
    });
  }
  if (route === "unreachable" && excluded.size === 0) {
    hints.push({
      exemption: exemption("all-improvements-made"),
      reason: "Even every recommended measure together is unlikely to reach C.",
    });
  }
  if (!alreadyC && result.cheapestSingleCost !== null && result.cheapestSingleCost > remaining) {
    hints.push({
      exemption: exemption("high-cost"),
      reason: "Even the cheapest recommended measure costs more than your remaining cap.",
    });
  }
  const planIds = new Set(
    result.cheapest?.candidateIds ?? result.bestWithinCap?.candidateIds ?? [],
  );
  const planLines = lines.filter((l) => planIds.has(l.id) && l.status !== "completed");
  if (planLines.some((l) => getMeasure(l.measureId).solidWallInsulation)) {
    hints.push({
      exemption: exemption("solid-wall-insulation"),
      reason:
        "This plan includes solid wall insulation. You may choose not to install it and record a solid wall insulation exemption, but you must still do the other relevant measures within the cap.",
    });
  }
  if (planLines.some((l) => l.consents.includes("freeholder") || l.consents.includes("planning"))) {
    hints.push({
      exemption: exemption("third-party-consent"),
      reason:
        "Some measures may need consent from a freeholder or the planning authority. If consent is refused, this exemption may apply.",
    });
  }

  const backtest = EVIDENCE.backtest;
  const assumptions = [
    `Ratings are modelled on the certificate's own step-by-step figures. A measure used out of the certificate's order starts from a lower rating, so it is adjusted for diminishing returns and given extra uncertainty.`,
    `A fresh assessment is assumed to vary by about ±${UNCERTAINTY.assessmentSd} SAP points (one standard deviation), ${UNCERTAINTY.evidence}. In that data, 1 in 6 unchanged homes landed in a different band on their next EPC.`,
    ...(backtest
      ? [
          `Backtested on ${backtest.inSequence.n} real homes that did their certificate's first steps: the median error was ${backtest.inSequence.medianAbsError} point${backtest.inSequence.medianAbsError === 1 ? "" : "s"}, and ${Math.round(backtest.inSequence.within90 * 100)}% of next EPCs fell inside the planner's 90% range.`,
        ]
      : []),
    "Costs are the indicative ranges printed on your EPC unless you enter your own quotes. They include installation but not making good, scaffolding or access works.",
    "Energy-saving materials and installation are zero-rated for VAT until March 2027.",
    `Rules as confirmed in the January 2026 government response, last checked ${formatLongDate(RULES.lastChecked)}. They still need Parliamentary approval.`,
  ];

  return {
    snapshot,
    compliance,
    cap: { ...cap, spentSinceOct2025: spent, remaining },
    effectiveSap,
    measures: lines,
    route,
    cheapest: toView(result.cheapest),
    safer: toView(result.safer),
    bestWithinCap: toView(result.bestWithinCap),
    maxProbability: result.maxProbability,
    confidence,
    exemptionHints: hints,
    warnings,
    fixedCosts: [...FIXED_COSTS],
    assumptions,
    evaluatedPlans: result.evaluated,
  };
}
