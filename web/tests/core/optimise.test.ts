import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type Candidate,
  evaluatePlan,
  type OptimiseInput,
  optimise,
} from "../../src/core/optimise";

function cand(id: string, uplift: number, cost: number, extra: Partial<Candidate> = {}): Candidate {
  return {
    id,
    title: id,
    sequence: null,
    uplift,
    upliftSdInSequence: 0.5,
    upliftSdOutOfSequence: 1,
    costLow: cost,
    costHigh: cost,
    capShare: 1,
    nonCapGrant: 0,
    exclusiveGroup: null,
    ...extra,
  };
}

function input(candidates: Candidate[], extra: Partial<OptimiseInput> = {}): OptimiseInput {
  return {
    currentSap: 60,
    candidates,
    confidence: 0.8,
    saferConfidence: 0.95,
    capRemaining: 10000,
    assessmentSd: 2,
    fixedCosts: [],
    ...extra,
  };
}

describe("optimise", () => {
  it("picks the cheapest combination that is likely to reach C", () => {
    const r = optimise(
      input([
        cand("loft", 4, 300),
        cand("walls", 12, 9000),
        cand("controls", 3, 400),
        cand("pv", 8, 5000),
      ]),
    );
    // loft + pv = +12 → 72 (P ≈ 0.92) for £5,300 beats walls alone (£9,000)
    expect(r.cheapest?.candidateIds.sort()).toEqual(["loft", "pv"]);
    expect(r.cheapest?.probabilityC).toBeGreaterThanOrEqual(0.8);
    expect(r.cheapest?.withinCap).toBe(true);
    expect(r.bestWithinCap).toBeNull();
  });

  it("respects exclusive groups", () => {
    const r = optimise(
      input([
        cand("boiler", 10, 2500, { exclusiveGroup: "main_heating" }),
        cand("hp", 11, 2600, { exclusiveGroup: "main_heating" }),
      ]),
    );
    expect(r.cheapest?.candidateIds).toHaveLength(1);
    expect(r.evaluated).toBe(2);
  });

  it("forces required candidates into every plan", () => {
    const r = optimise(
      input([cand("done", 5, 0), cand("cheap", 6, 100), cand("big", 15, 9000)], {
        required: new Set(["done"]),
      }),
    );
    expect(r.cheapest?.candidateIds).toContain("done");
  });

  it("offers the best plan within the cap when C costs more than the cap", () => {
    const r = optimise(
      input([cand("walls", 12, 12000), cand("loft", 3, 300)], { capRemaining: 10000 }),
    );
    expect(r.cheapest?.withinCap).toBe(false);
    expect(r.bestWithinCap?.candidateIds).toEqual(["loft"]);
  });

  it("fills the cap with the most rating, even when that makes C less 'lucky' (regression)", () => {
    // Found with real data: adding a cheap in-sequence step lowers variance, which lowers
    // P(C) when the mean is far below 69. The cap route must still include it.
    const r = optimise(
      input(
        [
          cand("loft", 1, 225, { sequence: 1 }),
          cand("walls", 12, 9000, { sequence: 2, upliftSdOutOfSequence: 2.4 }),
          cand("draughts", 2, 100, { sequence: 4, upliftSdOutOfSequence: 0.75 }),
          cand("pv", 6, 15000, { sequence: 7 }),
        ],
        { currentSap: 47, assessmentSd: 3, capRemaining: 10000 },
      ),
    );
    expect(r.bestWithinCap?.candidateIds.sort()).toEqual(["draughts", "loft", "walls"]);
    expect(r.bestWithinCap?.expectedSap).toBe(62);
  });

  it("excludes fossil-fuel spend from the cap but not from the cost", () => {
    const plan = evaluatePlan(input([]), [cand("boiler", 8, 3000, { capShare: 0 })]);
    expect(plan.cost.mid).toBe(3000);
    expect(plan.capCounted.mid).toBe(0);
  });

  it("nets non-cap grants off both cost and cap", () => {
    const plan = evaluatePlan(input([]), [cand("hp", 5, 11000, { nonCapGrant: 7500 })]);
    expect(plan.cost.mid).toBe(3500);
    expect(plan.capCounted.mid).toBe(3500);
  });

  it("uses tighter uncertainty for measures done in the certificate's order", () => {
    const a = cand("a", 4, 100, { sequence: 1 });
    const b = cand("b", 4, 100, { sequence: 2 });
    const inOrder = evaluatePlan(input([]), [a, b]);
    const skipped = evaluatePlan(input([]), [b]);
    expect(inOrder.sd).toBeCloseTo(Math.sqrt(2 ** 2 + 0.5 ** 2 + 0.5 ** 2), 9);
    expect(skipped.sd).toBeCloseTo(Math.sqrt(2 ** 2 + 1), 9);
  });

  it("returns nothing when no candidate raises the rating", () => {
    const r = optimise(input([cand("x", 0, 100), cand("y", -2, 100)]));
    expect(r.cheapest).toBeNull();
    expect(r.evaluated).toBe(0);
  });

  it("matches brute force on random inputs (property test)", () => {
    const arbCandidate = fc.record({
      uplift: fc.integer({ min: 1, max: 12 }),
      cost: fc.integer({ min: 10, max: 9000 }),
      group: fc.constantFrom(null, "main_heating"),
    });
    fc.assert(
      fc.property(fc.array(arbCandidate, { minLength: 1, maxLength: 7 }), (specs) => {
        const candidates = specs.map((s, i) =>
          cand(`c${i}`, s.uplift, s.cost, { exclusiveGroup: s.group }),
        );
        const inp = input(candidates);
        const result = optimise(inp);
        let bestCost = Number.POSITIVE_INFINITY;
        for (let mask = 1; mask < 1 << candidates.length; mask += 1) {
          const chosen = candidates.filter((_, i) => mask & (1 << i));
          if (chosen.filter((c) => c.exclusiveGroup).length > 1) continue;
          const plan = evaluatePlan(inp, chosen);
          if (plan.probabilityC >= 0.8) bestCost = Math.min(bestCost, plan.cost.mid);
        }
        if (bestCost === Number.POSITIVE_INFINITY) return result.cheapest === null;
        return result.cheapest !== null && Math.abs(result.cheapest.cost.mid - bestCost) < 1e-6;
      }),
      { numRuns: 300 },
    );
  });
});
