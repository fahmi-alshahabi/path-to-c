import { describe, expect, it } from "vitest";
import {
  CertificateParseError,
  currentMethodology,
  normaliseCertificate,
} from "../../src/core/epc";
import liveShape from "../fixtures/live-shape-semi-d61.json";
import sample20 from "../fixtures/mhclg-rdsap-20.0.0-sample.json";
import sample21 from "../fixtures/mhclg-rdsap-21.0.1-sample.json";
import terrace from "../fixtures/terrace-d58.json";

describe("normaliseCertificate", () => {
  it("reads the government's RdSAP 21.0.1 sample", () => {
    const s = normaliseCertificate(sample21, "1234-5678-9012-3456-7890");
    expect(s.certificateNumber).toBe("1234-5678-9012-3456-7890");
    expect(s.sapCurrent).toBe(50);
    expect(s.sapPotential).toBe(72);
    expect(s.bandCurrent).toBe("E");
    expect(s.lodgedOn).toBe("2025-04-04");
    expect(s.tenure).toBe("owner-occupied");
    expect(s.mainsGas).toBe(true);
    expect(s.dwellingType).toBe("Mid-terrace house");
    expect(s.floorAreaM2).toBe(55);
    expect(s.methodology.isCurrentMethodology).toBe(true);
    expect(s.features.walls).toContain("Solid brick");
    expect(s.features.walls).toContain("Cavity wall");
    expect(s.address).toBe("1 Some Street, Whitbury");
    expect(s.recommendations.map((r) => r.measureId)).toEqual([
      "solid_wall_insulation",
      "solar_water_heating",
      "solar_pv",
    ]);
    expect(s.recommendations.map((r) => r.upliftInSequence)).toEqual([20, 2, 11]);
    expect(s.recommendations[0]?.indicativeCost).toEqual({ low: 220, high: 250 });
  });

  it("reads the older RdSAP 20.0.0 sample without throwing", () => {
    const s = normaliseCertificate(sample20);
    expect(Number.isFinite(s.sapCurrent)).toBe(true);
    expect(Array.isArray(s.recommendations)).toBe(true);
  });

  it("unwraps the API's data envelope and computes step uplifts", () => {
    const s = normaliseCertificate(terrace);
    expect(s.certificateNumber).toBe("0000-1111-2222-3333-4444");
    expect(s.tenure).toBe("rented-private");
    expect(s.recommendations).toHaveLength(7);
    expect(s.recommendations.map((r) => r.upliftInSequence)).toEqual([3, 7, 2, 1, 2, 6, 6]);
  });

  it("sorts recommendations by sequence and maps free text", () => {
    const s = normaliseCertificate({
      energy_rating_current: "60",
      suggested_improvements: [
        {
          sequence: 2,
          energy_performance_rating: 66,
          improvement_details: {
            improvement_texts: { improvement_summary: "Cavity wall insulation" },
          },
        },
        {
          sequence: 1,
          energy_performance_rating: 62,
          improvement_details: { improvement_number: 5 },
        },
      ],
    });
    expect(s.sapCurrent).toBe(60);
    expect(s.bandCurrent).toBe("D");
    expect(s.recommendations.map((r) => r.measureId)).toEqual([
      "loft_insulation",
      "cavity_wall_insulation",
    ]);
    expect(s.recommendations.map((r) => r.upliftInSequence)).toEqual([2, 4]);
    expect(s.methodology.isCurrentMethodology).toBe(false);
  });

  it("propagates unknown ratings instead of inventing uplifts", () => {
    const s = normaliseCertificate({
      energy_rating_current: 50,
      suggested_improvements: [
        { sequence: 1, improvement_details: { improvement_number: 5 } },
        {
          sequence: 2,
          energy_performance_rating: 60,
          improvement_details: { improvement_number: 6 },
        },
      ],
    });
    expect(s.recommendations.map((r) => r.upliftInSequence)).toEqual([null, null]);
  });

  it("reads the live API's shape (string descriptions, object savings, old methodology)", () => {
    const s = normaliseCertificate(liveShape, "9999-9999-9999-9999-9999");
    expect(s.sapCurrent).toBe(61);
    expect(s.features.walls).toBe(
      "Sandstone or limestone, as built, no insulation (assumed); Solid brick, as built, no insulation (assumed)",
    );
    expect(s.features.mainHeating).toBe("Boiler and radiators, mains gas");
    expect(s.recommendations.map((r) => r.typicalSavingGbpPerYear)).toEqual([350, 38, 52, 361]);
    expect(s.recommendations.map((r) => r.upliftInSequence)).toEqual([11, 1, 1, 7]);
    expect(s.recommendations[2]?.indicativeCost).toEqual({ low: 45, high: 45 });
    expect(s.methodology.isCurrentMethodology).toBe(false);
  });

  it.each([
    [10.2, null, true],
    [9.94, "RdSAP-Schema-21.0.1", false],
    [null, "RdSAP-Schema-21.0.0", true],
    [null, "RdSAP-Schema-20.0.0", false],
    [null, "RdSAP-Schema-17.1", false],
    [null, "SAP-Schema-19.1.0", true],
    [null, "SAP-Schema-18.0.0", false],
    [null, null, false],
  ])("detects methodology for sap %s / %s", (sap, schema, expected) => {
    expect(currentMethodology(sap, schema)).toBe(expected);
  });

  it("rejects payloads without a rating", () => {
    expect(() => normaliseCertificate({ data: { postcode: "BS1 1AA" } })).toThrow(
      CertificateParseError,
    );
    expect(() => normaliseCertificate("nope")).toThrow(CertificateParseError);
    expect(() => normaliseCertificate(null)).toThrow(CertificateParseError);
  });
});
