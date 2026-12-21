import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { normaliseCertificate } from "../../src/core/epc";
import { EVIDENCE } from "../../src/core/evidence";
import { buildPlan, CAP_FIT_TEXT, capFit, forecastWorks, UNCERTAINTY } from "../../src/core/plan";
import upliftSlopes from "../../src/core/uplift-slopes.json";
import terrace from "../fixtures/terrace-d58.json";

const today = "2026-12-20";
const snapshot = normaliseCertificate(terrace);

function titles(ids: readonly string[] | undefined, plan: ReturnType<typeof buildPlan>) {
  return (ids ?? []).map((id) => plan.measures.find((m) => m.id === id)?.measureId).sort();
}

describe("capFit", () => {
  it.each([
    [{ low: 4_000, mid: 6_000, high: 8_000 }, 10_000, "fits"],
    [{ low: 10_000, mid: 10_000, high: 10_000 }, 10_000, "fits"],
    [{ low: 4_060, mid: 9_090, high: 14_120 }, 10_000, "fits-at-mid"],
    [{ low: 4_905, mid: 10_135, high: 15_365 }, 10_000, "over-at-mid"],
    [{ low: 11_000, mid: 12_000, high: 13_000 }, 10_000, "over"],
    [{ low: 50, mid: 75, high: 100 }, 0, "over"],
  ])("%j against a cap of %d is %s", (counted, cap, expected) => {
    expect(capFit(counted, cap)).toBe(expected);
  });

  it("agrees with the planner's mid-estimate judgement", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 30_000 }),
        fc.integer({ min: 0, max: 30_000 }),
        fc.integer({ min: 0, max: 20_000 }),
        (a, b, cap) => {
          const [low, high] = a <= b ? [a, b] : [b, a];
          const fit = capFit({ low, mid: (low + high) / 2, high }, cap);
          expect(fit === "fits" || fit === "fits-at-mid").toBe((low + high) / 2 <= cap);
          expect(CAP_FIT_TEXT[fit].length).toBeGreaterThan(0);
        },
      ),
    );
  });
});

describe("buildPlan on a typical D-rated terrace", () => {
  const plan = buildPlan(snapshot, { today });

  it("finds a likely route to C within the cap", () => {
    expect(plan.route).toBe("works-within-cap");
    expect(plan.cheapest).not.toBeNull();
    expect(plan.cheapest?.probabilityC).toBeGreaterThanOrEqual(0.8);
    expect(plan.cheapest?.bandExpected).toMatch(/[ABC]/);
  });

  it("avoids expensive solid wall insulation when cheaper measures suffice", () => {
    const ids = titles(plan.cheapest?.measureIds, plan);
    expect(ids).not.toContain("solid_wall_insulation");
    expect(ids).toContain("loft_insulation");
    expect(ids).toContain("heating_controls");
  });

  it("does not count a new gas boiler towards the cap", () => {
    const boiler = plan.measures.find((m) => m.measureId === "condensing_boiler");
    expect(boiler?.countsTowardCap).toBe(false);
    if (plan.cheapest?.measureIds.includes(boiler?.id ?? "")) {
      expect(plan.cheapest.capCounted.mid).toBeLessThan(plan.cheapest.cost.mid);
    }
  });

  it("includes a new EPC in every works plan", () => {
    expect(plan.fixedCosts[0]?.label).toMatch(/New EPC/);
    const measuresOnly = (plan.cheapest?.measureIds ?? [])
      .map((id) => plan.measures.find((m) => m.id === id))
      .reduce((sum, m) => sum + ((m?.cost.low ?? 0) + (m?.cost.high ?? 0)) / 2, 0);
    expect(plan.cheapest?.cost.mid).toBeGreaterThan(measuresOnly);
  });

  it("ranks value for money", () => {
    const loft = plan.measures.find((m) => m.measureId === "loft_insulation");
    const walls = plan.measures.find((m) => m.measureId === "solid_wall_insulation");
    expect(loft?.pointsPerThousand).toBeGreaterThan(walls?.pointsPerThousand ?? 0);
  });
});

describe("buildPlan options", () => {
  it("re-plans when the landlord rules out a measure", () => {
    const base = buildPlan(snapshot, { today });
    const firstId = base.cheapest?.measureIds.find((id) => id !== "rec-1") ?? "rec-6";
    const seq = Number(firstId.replace("rec-", ""));
    const replanned = buildPlan(snapshot, { today, excludedSequences: [seq] });
    expect(replanned.cheapest?.measureIds ?? []).not.toContain(firstId);
    expect(replanned.measures.find((m) => m.id === firstId)?.status).toBe("excluded");
  });

  it("treats completed measures as free and already counted", () => {
    const plan = buildPlan(snapshot, { today, completedSequences: [1, 2] });
    expect(plan.effectiveSap).toBe(68);
    expect(plan.cheapest?.measureIds).toEqual(expect.arrayContaining(["rec-1", "rec-2"]));
    expect(plan.cheapest?.cost.mid ?? 0).toBeLessThan(2000);
  });

  it("uses quotes the landlord enters", () => {
    const plan = buildPlan(snapshot, { today, costOverrides: { 1: { low: 500, high: 500 } } });
    const loft = plan.measures.find((m) => m.sequence === 1);
    expect(loft?.costSource).toBe("quote");
    expect(loft?.cost).toEqual({ low: 500, high: 500 });
  });

  it("applies the property value adjustment", () => {
    const plan = buildPlan(snapshot, {
      today,
      propertyValueGbp: 60000,
      spentSinceOct2025Gbp: 1000,
    });
    expect(plan.cap.capGbp).toBe(6000);
    expect(plan.cap.remaining).toBe(5000);
    expect(plan.exemptionHints.map((h) => h.exemption.id)).toContain("property-value-adjustment");
  });

  it("switches to the cost-cap route when C is out of reach within the cap", () => {
    const plan = buildPlan(snapshot, {
      today,
      propertyValueGbp: 20000,
      excludedSequences: [5, 6, 7],
    });
    expect(["works-exceed-cap", "unreachable"]).toContain(plan.route);
    expect(plan.exemptionHints.map((h) => h.exemption.id)).toContain("cost-cap");
    expect(plan.bestWithinCap?.withinCap).toBe(true);
  });

  it("recognises homes that are already C", () => {
    const already = buildPlan({ ...snapshot, sapCurrent: 71, bandCurrent: "C" }, { today });
    expect(already.route).toBe("already-compliant");
    expect(already.cheapest).toBeNull();
    expect(already.compliance.status).toBe("locked-in");
  });

  it("quotes the register's solar PV evidence on PV lines", () => {
    const plan = buildPlan(snapshot, { today });
    const pv = plan.measures.find((m) => m.measureId === "solar_pv");
    expect(pv?.notes.join(" ")).toMatch(
      /homes whose only recorded change was the recommended solar PV/,
    );
  });

  it("states the backtest result in the assumptions", () => {
    const plan = buildPlan(snapshot, { today });
    expect(plan.assumptions.join(" ")).toMatch(/Backtested on \d+ real homes/);
  });

  it("warns about old methodology and old certificates", () => {
    const old = buildPlan(
      {
        ...snapshot,
        lodgedOn: "2016-01-01",
        methodology: {
          schemaType: "RdSAP-Schema-17.0",
          sapVersion: 9.92,
          isCurrentMethodology: false,
        },
      },
      { today },
    );
    expect(old.warnings.join(" ")).toMatch(/older methodology/);
    expect(old.warnings.join(" ")).toMatch(/over five years old/);
  });
});

describe("forecastWorks (used by the backtest)", () => {
  // Certificate path: 58 → loft 61 → walls 68 → floor 70 → cylinder 71 → controls 73 → boiler 79 → PV 85.
  it("follows the certificate exactly for its first steps", () => {
    const forecast = forecastWorks(snapshot, [1, 2], { today });
    expect(forecast.expectedSap).toBe(68);
    expect(forecast.sd).toBeCloseTo(Math.sqrt(3 ** 2 + 2 * 0.5 ** 2), 9);
  });

  it("adds a share of the boiler's diminishing-returns slope when earlier steps are skipped", () => {
    // The boiler alone starts 15 points below the certificate's assumed 73.
    const slope = upliftSlopes.slopes.condensing_boiler;
    const shift = UNCERTAINTY.outOfSequenceSlopeFactor * -slope * 15;
    expect(shift).toBeGreaterThan(0);
    expect(forecastWorks(snapshot, [6], { today }).expectedSap).toBeCloseTo(58 + 6 + shift, 9);
    expect(forecastWorks(snapshot, [6], { today }, 0).expectedSap).toBe(64);
  });
});

describe("published evidence", () => {
  it("is filled in by the backtest and internally consistent", () => {
    const backtest = EVIDENCE.backtest;
    const pv = EVIDENCE.solarPv;
    expect(EVIDENCE.generatedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(backtest?.inSequence.n).toBeGreaterThan(30);
    expect(backtest?.inSequence.within90).toBeGreaterThan(0);
    expect(backtest?.inSequence.within90).toBeLessThanOrEqual(1);
    expect(pv?.homes).toBeGreaterThan(30);
    expect(pv?.medianActualUplift).toBeGreaterThan(pv?.medianCertificateUplift ?? 0);
  });
});
