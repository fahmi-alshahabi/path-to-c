import { BAND_FLOOR, sapToBand } from "./bands";
import type { PropertySnapshot, Recommendation } from "./epc";
import { getMeasure, type MeasureDef, type MeasureId } from "./measures";
import { type CostRange, midpoint } from "./money";
import {
  type Candidate,
  type FixedCost,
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
  RULES,
} from "./rules";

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

export function buildPlan(snapshot: PropertySnapshot, options: PlannerOptions): PlanResult {
  const confidence = options.confidence ?? DEFAULT_CONFIDENCE;
  const excluded = new Set(options.excludedSequences ?? []);
  const completed = new Set(options.completedSequences ?? []);
  const useBus = options.useBoilerUpgradeScheme ?? true;
  const spent = Math.max(0, options.spentSinceOct2025Gbp ?? 0);
  const cap = costCap(options.propertyValueGbp);
  const remaining = Math.max(0, cap.capGbp - spent);
  const compliance = assessCompliance(snapshot, options.today);
  const warnings: string[] = [];

  const lines: MeasureLine[] = snapshot.recommendations.map((rec) => {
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

  const candidates: Candidate[] = lines
    .filter((l) => (l.status === "candidate" || l.status === "completed") && l.uplift !== null)
    .map((l) => {
      const isDone = l.status === "completed";
      const uplift = l.uplift ?? 0;
      return {
        id: l.id,
        title: l.title,
        sequence: l.sequence,
        uplift,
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

  const completedUplift = candidates
    .filter((c) => completed.has(c.sequence ?? -1))
    .reduce((sum, c) => sum + c.uplift, 0);
  const effectiveSap = snapshot.sapCurrent + completedUplift;

  const fixedCosts: FixedCost[] = [
    {
      label: "New EPC after the works, to record the new rating",
      low: RULES.newEpcCostGbp.low,
      high: RULES.newEpcCostGbp.high,
      countsTowardCap: true,
    },
  ];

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
    result = optimise({
      currentSap: snapshot.sapCurrent,
      candidates,
      confidence,
      saferConfidence: Math.max(SAFER_CONFIDENCE, confidence),
      capRemaining: remaining,
      assessmentSd: UNCERTAINTY.assessmentSd,
      fixedCosts,
      required: new Set(candidates.filter((c) => completed.has(c.sequence ?? -1)).map((c) => c.id)),
    });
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

  const assumptions = [
    `Ratings are modelled on the certificate's own step-by-step figures. Measures used out of the certificate's order get extra uncertainty.`,
    `A fresh assessment is assumed to vary by about ±${UNCERTAINTY.assessmentSd} SAP points (one standard deviation), ${UNCERTAINTY.evidence}. In that data, 1 in 6 unchanged homes landed in a different band on their next EPC.`,
    "Costs are the indicative ranges printed on your EPC unless you enter your own quotes. They include installation but not making good, scaffolding or access works.",
    "Energy-saving materials and installation are zero-rated for VAT until March 2027.",
    `Rules as confirmed in the January 2026 government response, last checked ${RULES.lastChecked}. They still need Parliamentary approval.`,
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
    fixedCosts,
    assumptions,
    evaluatedPlans: result.evaluated,
  };
}
