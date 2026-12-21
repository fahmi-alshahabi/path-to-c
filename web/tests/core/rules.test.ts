import { describe, expect, it } from "vitest";
import type { PropertySnapshot } from "../../src/core/epc";
import { addYears, assessCompliance, costCap, daysBetween, epcExpiry } from "../../src/core/rules";

function snapshot(sap: number, lodgedOn: string | null): PropertySnapshot {
  return {
    certificateNumber: null,
    address: null,
    postcode: null,
    uprn: null,
    lodgedOn,
    sapCurrent: sap,
    sapPotential: null,
    bandCurrent: sap >= 69 ? "C" : sap >= 55 ? "D" : sap >= 39 ? "E" : "F",
    dwellingType: null,
    floorAreaM2: null,
    tenure: "unknown",
    mainsGas: null,
    features: {
      walls: null,
      roof: null,
      floor: null,
      windows: null,
      mainHeating: null,
      heatingControls: null,
      hotWater: null,
      lighting: null,
      secondaryHeating: null,
    },
    methodology: { schemaType: null, sapVersion: 10.2, isCurrentMethodology: true },
    recommendations: [],
  };
}

describe("date helpers", () => {
  it("adds years and handles 29 February", () => {
    expect(addYears("2020-02-29", 10)).toBe("2030-02-28");
    expect(addYears("2024-02-29", 4)).toBe("2028-02-29");
    expect(epcExpiry("2021-06-15")).toBe("2031-06-15");
  });

  it("counts days between ISO dates", () => {
    expect(daysBetween("2026-12-20", "2026-12-21")).toBe(1);
    expect(daysBetween("2029-09-30", "2029-09-30")).toBe(0);
    expect(daysBetween("2026-12-20", "2025-12-20")).toBe(-365);
    expect(() => daysBetween("20-12-2026", "2026-12-21")).toThrow(RangeError);
  });
});

describe("costCap", () => {
  it("is £10,000 by default", () => {
    expect(costCap()).toEqual({ capGbp: 10000, basis: "standard" });
    expect(costCap(250000)).toEqual({ capGbp: 10000, basis: "standard" });
    expect(costCap(100000)).toEqual({ capGbp: 10000, basis: "standard" });
  });

  it("is 10% of value for homes under £100,000", () => {
    expect(costCap(85000)).toEqual({ capGbp: 8500, basis: "property-value-adjustment" });
  });

  it("ignores nonsense values", () => {
    expect(costCap(-5).basis).toBe("standard");
    expect(costCap(Number.NaN).basis).toBe("standard");
    expect(costCap(null).basis).toBe("standard");
  });
});

describe("assessCompliance", () => {
  const today = "2026-12-20";

  it("flags homes below E as urgent", () => {
    const a = assessCompliance(snapshot(30, "2022-01-01"), today);
    expect(a.status).toBe("below-e");
    expect(a.urgent).toBe(true);
  });

  it("explains the route for homes below C", () => {
    const a = assessCompliance(snapshot(60, "2022-01-01"), today);
    expect(a.status).toBe("below-c");
    expect(a.headline).toContain("9 SAP points");
    expect(a.deadlines.map((d) => d.date)).toEqual(["2029-09-30", "2030-10-01", "2032-01-01"]);
    expect(a.deadlines[0]?.daysLeft).toBe(daysBetween(today, "2029-09-30"));
  });

  it("recognises a C rating that is locked in until expiry", () => {
    const a = assessCompliance(snapshot(72, "2023-05-01"), today);
    expect(a.status).toBe("locked-in");
    expect(a.epcExpiresOn).toBe("2033-05-01");
  });

  it("asks for renewal when a C certificate expires before the cut-off", () => {
    const a = assessCompliance(snapshot(70, "2018-03-01"), today);
    expect(a.status).toBe("renew-before-cutoff");
  });

  it("detects expired certificates", () => {
    const a = assessCompliance(snapshot(60, "2015-01-01"), today);
    expect(a.status).toBe("epc-expired");
    expect(a.urgent).toBe(true);
  });

  it("closes the legacy route after 30 September 2029", () => {
    const a = assessCompliance(snapshot(60, "2025-01-01"), "2029-10-01");
    expect(a.status).toBe("legacy-route-closed");
    expect(a.deadlines.map((d) => d.date)).not.toContain("2029-09-30");
  });

  it("writes a locked-in C's expiry date in words", () => {
    const a = assessCompliance(snapshot(72, "2023-05-01"), today);
    expect(a.detail).toContain("until it expires on 1 May 2033");
  });

  it("says 1 SAP point, not 1 SAP points", () => {
    expect(assessCompliance(snapshot(68, "2022-01-01"), today).headline).toContain(
      "1 SAP point short of C",
    );
  });

  it("never shows a raw ISO date or a wrong plural in its messages", () => {
    for (const day of [today, "2029-10-01"]) {
      for (const lodged of ["2008-05-01", "2015-01-01", "2018-03-01", "2023-05-01", "2026-11-30"]) {
        for (const sap of [10, 40, 60, 68, 69, 72, 85]) {
          const { headline, detail } = assessCompliance(snapshot(sap, lodged), day);
          const text = `${headline} ${detail}`;
          expect(text, `${sap} ${lodged} ${day}`).not.toMatch(/\d{4}-\d{2}-\d{2}/);
          expect(text, `${sap} ${lodged} ${day}`).not.toMatch(/\b1 SAP points\b/);
        }
      }
    }
  });
});
