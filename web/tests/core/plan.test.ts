import { describe, expect, it } from "vitest";
import { normaliseCertificate } from "../../src/core/epc";
import { buildPlan } from "../../src/core/plan";
import terrace from "../fixtures/terrace-d58.json";

const today = "2026-12-20";
const snapshot = normaliseCertificate(terrace);

function titles(ids: readonly string[] | undefined, plan: ReturnType<typeof buildPlan>) {
  return (ids ?? []).map((id) => plan.measures.find((m) => m.id === id)?.measureId).sort();
}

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
