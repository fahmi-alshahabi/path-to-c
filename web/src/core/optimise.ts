import { C_THRESHOLD_CONTINUOUS } from "./bands";
import { probabilityAtLeast } from "./stats";

/**
 * Exhaustive plan search.
 *
 * Certificates recommend a handful of measures (typically 3–8, at most ~15), so checking
 * every subset is fast, exact and easy to explain, with no heuristics to tune. Each subset's
 * final rating is modelled as Normal(mean, sd) and its chance of reaching C is
 * P(final >= 68.5).
 */

export interface Candidate {
  id: string;
  title: string;
  /** Position on the certificate (1-based); null for measures not on it. */
  sequence: number | null;
  /** Expected SAP points this measure adds when done in the certificate's order. */
  uplift: number;
  /** The certificate's rating just before this step (in its order); null if unknown. */
  sapBefore: number | null;
  /**
   * Diminishing returns: change in uplift per SAP point of starting rating (≤ 0). A home
   * that skips earlier steps starts this one lower, so the step adds more.
   */
  upliftSlope: number;
  /** Extra uncertainty (SD, SAP points) when used out of the certificate's order. */
  upliftSdOutOfSequence: number;
  /** SD from rounding when used exactly as on the certificate. */
  upliftSdInSequence: number;
  costLow: number;
  costHigh: number;
  /** Fraction of the cost that counts towards the cap (0 for fossil-fuel heating). */
  capShare: number;
  /** Grant that reduces out-of-pocket cost but does NOT count towards the cap (e.g. BUS). */
  nonCapGrant: number;
  exclusiveGroup: string | null;
}

export interface FixedCost {
  label: string;
  low: number;
  high: number;
  countsTowardCap: boolean;
}

export interface OptimiseInput {
  currentSap: number;
  candidates: readonly Candidate[];
  /** Required probability of reaching C for the "cheapest likely" plan, e.g. 0.8. */
  confidence: number;
  /** Required probability for the "safer" plan, e.g. 0.95. */
  saferConfidence: number;
  /** Cap still available after spend since 1 Oct 2025. */
  capRemaining: number;
  /** SD (SAP points) of a fresh assessment around the modelled rating. */
  assessmentSd: number;
  /** Costs every works plan incurs (e.g. a new EPC afterwards). */
  fixedCosts: readonly FixedCost[];
  /** Candidate ids that must be in every plan (e.g. already booked). */
  required?: ReadonlySet<string>;
  /**
   * Share (0–1) of each candidate's `upliftSlope` applied when it is used out of the
   * certificate's order. 0 treats uplifts as purely additive.
   */
  slopeFactor?: number;
}

export interface CostTriple {
  low: number;
  mid: number;
  high: number;
}

export interface PlanOption {
  candidateIds: string[];
  expectedSap: number;
  sd: number;
  probabilityC: number;
  cost: CostTriple;
  capCounted: CostTriple;
  withinCap: boolean;
}

export interface OptimiseResult {
  /** Cheapest plan with P(C) >= confidence, if any exists at all. */
  cheapest: PlanOption | null;
  /** Cheapest plan with P(C) >= saferConfidence, if different from `cheapest`. */
  safer: PlanOption | null;
  /** When reaching C costs more than the cap: the plan within the cap with the best chance. */
  bestWithinCap: PlanOption | null;
  /** Cheapest single measure, for the high-cost exemption check. */
  cheapestSingleCost: number | null;
  /** Highest probability achievable with every measure considered. */
  maxProbability: number;
  evaluated: number;
}

export const MAX_CANDIDATES = 20;

function triple(low: number, high: number): CostTriple {
  return { low, mid: (low + high) / 2, high };
}

/** Certificate order first; measures that aren't on the certificate go last. */
function byCertificateOrder(a: Candidate, b: Candidate): number {
  return (a.sequence ?? Number.POSITIVE_INFINITY) - (b.sequence ?? Number.POSITIVE_INFINITY);
}

export function evaluatePlan(input: OptimiseInput, chosen: readonly Candidate[]): PlanOption {
  const chosenSequences = new Set(chosen.map((c) => c.sequence).filter((s) => s !== null));
  const slopeFactor = input.slopeFactor ?? 0;
  let rating = input.currentSap;
  let variance = input.assessmentSd ** 2;
  let low = 0;
  let high = 0;
  let capLow = 0;
  let capHigh = 0;

  const inOrder = chosen.every((c, i) => {
    const previous = chosen[i - 1];
    return previous === undefined || byCertificateOrder(previous, c) <= 0;
  });
  for (const c of inOrder ? chosen : [...chosen].sort(byCertificateOrder)) {
    // In sequence = every earlier certificate step is also in the plan, so the
    // certificate's own cumulative figures apply exactly (up to rounding).
    let inSequence = c.sequence !== null;
    if (c.sequence !== null) {
      for (let s = 1; s < c.sequence; s += 1) {
        if (!chosenSequences.has(s)) {
          inSequence = false;
          break;
        }
      }
    }
    // Out of order, this step starts below the certificate's assumed starting rating
    // (`gap` ≤ 0). With a negative slope it then adds more than the certificate shows.
    // The shift is uncertain (slopeFactor is a judgement), so it also adds its own size
    // as extra standard deviation.
    let shift = 0;
    if (!inSequence && c.sapBefore !== null && slopeFactor > 0) {
      const gap = Math.min(0, rating - c.sapBefore);
      shift = slopeFactor * Math.min(0, c.upliftSlope) * gap;
    }
    rating += c.uplift + shift;
    const sd = inSequence ? c.upliftSdInSequence : c.upliftSdOutOfSequence;
    variance += sd * sd + shift * shift;
    low += Math.max(0, c.costLow - c.nonCapGrant);
    high += Math.max(0, c.costHigh - c.nonCapGrant);
    capLow += Math.max(0, c.costLow - c.nonCapGrant) * c.capShare;
    capHigh += Math.max(0, c.costHigh - c.nonCapGrant) * c.capShare;
  }

  if (chosen.length > 0) {
    for (const f of input.fixedCosts) {
      low += f.low;
      high += f.high;
      if (f.countsTowardCap) {
        capLow += f.low;
        capHigh += f.high;
      }
    }
  }

  const expectedSap = rating;
  const sd = Math.sqrt(variance);
  const capCounted = triple(capLow, capHigh);
  return {
    candidateIds: chosen.map((c) => c.id),
    expectedSap,
    sd,
    probabilityC: probabilityAtLeast(expectedSap, sd, C_THRESHOLD_CONTINUOUS),
    cost: triple(low, high),
    capCounted,
    withinCap: capCounted.mid <= input.capRemaining,
  };
}

/** Lower is better: cost first, then higher probability, then fewer measures. */
function better(a: PlanOption, b: PlanOption | null): boolean {
  if (b === null) return true;
  if (Math.abs(a.cost.mid - b.cost.mid) > 0.5) return a.cost.mid < b.cost.mid;
  if (Math.abs(a.probabilityC - b.probabilityC) > 1e-9) return a.probabilityC > b.probabilityC;
  return a.candidateIds.length < b.candidateIds.length;
}

export function optimise(input: OptimiseInput): OptimiseResult {
  // Certificate order, so every subset below is built already sorted for evaluatePlan.
  const candidates = input.candidates
    .filter((c) => c.uplift > 0)
    .slice(0, MAX_CANDIDATES)
    .sort(byCertificateOrder);
  const n = candidates.length;
  const required = input.required ?? new Set<string>();
  const requiredMask = candidates.reduce(
    (mask, c, i) => (required.has(c.id) ? mask | (1 << i) : mask),
    0,
  );

  let cheapest: PlanOption | null = null;
  let safer: PlanOption | null = null;
  let bestWithinCap: PlanOption | null = null;
  let maxProbability = 0;
  let evaluated = 0;

  const total = 1 << n;
  for (let mask = 1; mask < total; mask += 1) {
    if ((mask & requiredMask) !== requiredMask) continue;
    const chosen: Candidate[] = [];
    const groups = new Set<string>();
    let valid = true;
    for (let i = 0; i < n; i += 1) {
      if ((mask & (1 << i)) === 0) continue;
      const c = candidates[i];
      if (!c) continue;
      if (c.exclusiveGroup) {
        if (groups.has(c.exclusiveGroup)) {
          valid = false;
          break;
        }
        groups.add(c.exclusiveGroup);
      }
      chosen.push(c);
    }
    if (!valid) continue;

    evaluated += 1;
    const plan = evaluatePlan(input, chosen);
    maxProbability = Math.max(maxProbability, plan.probabilityC);
    if (plan.probabilityC >= input.confidence && better(plan, cheapest)) cheapest = plan;
    if (plan.probabilityC >= input.saferConfidence && better(plan, safer)) safer = plan;
    // Within the cap, maximise the expected rating, not P(C). When C is out of reach,
    // P(C) rewards *uncertainty* (a wider spread puts more mass above the line), which
    // would wrongly drop cheap, certain measures. Ties: higher P(C), then cheaper.
    if (plan.withinCap) {
      const beats =
        bestWithinCap === null ||
        plan.expectedSap > bestWithinCap.expectedSap + 1e-9 ||
        (Math.abs(plan.expectedSap - bestWithinCap.expectedSap) <= 1e-9 &&
          (plan.probabilityC > bestWithinCap.probabilityC + 1e-9 ||
            (Math.abs(plan.probabilityC - bestWithinCap.probabilityC) <= 1e-9 &&
              better(plan, bestWithinCap))));
      if (beats) bestWithinCap = plan;
    }
  }

  if (safer && cheapest && safer.candidateIds.join() === cheapest.candidateIds.join()) safer = null;
  const needsCapRoute = cheapest === null || !cheapest.withinCap;

  const singleCosts = candidates.map((c) => Math.max(0, c.costLow - c.nonCapGrant) * c.capShare);
  return {
    cheapest,
    safer,
    bestWithinCap: needsCapRoute ? bestWithinCap : null,
    cheapestSingleCost: singleCosts.length > 0 ? Math.min(...singleCosts) : null,
    maxProbability,
    evaluated,
  };
}
