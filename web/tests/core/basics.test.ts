import { describe, expect, it } from "vitest";
import { formatAddressParts } from "../../src/core/address";
import { pointsToC, sapToBand } from "../../src/core/bands";

describe("formatAddressParts", () => {
  it.each([
    [["3", "Effingham Road", null, null, "BRISTOL"], "3 Effingham Road, Bristol"],
    [["Flat 2", "10 High Street", "", "BRISTOL"], "Flat 2, 10 High Street, Bristol"],
    [["12A", "Mill Lane", "WESTON-SUPER-MARE"], "12A Mill Lane, Weston-Super-Mare"],
    [["1 Quay", "NEWCASTLE UPON TYNE"], "1 Quay, Newcastle upon Tyne"],
    [["5 Rose Close", "BS1"], "5 Rose Close, BS1"],
    [["3,", "Effingham Road", "BRISTOL"], "3 Effingham Road, Bristol"],
    [["3, Effingham Road", "BRISTOL"], "3 Effingham Road, Bristol"],
    [["12a,Mill Lane", "Bristol"], "12a Mill Lane, Bristol"],
    [["Flat 3, Park House", "Bristol"], "Flat 3, Park House, Bristol"],
    [["Flat 4,", "Park House,", "Bristol"], "Flat 4, Park House, Bristol"],
    [[",", "Bristol"], "Bristol"],
    [[null, undefined, " "], ""],
  ])("formats %j", (parts, expected) => {
    expect(formatAddressParts(parts)).toBe(expected);
  });
});

import { measureForImprovementNumber, measureForText } from "../../src/core/measures";
import { formatRange, parseIndicativeCost } from "../../src/core/money";
import { normalCdf, probabilityAtLeast } from "../../src/core/stats";

describe("sapToBand", () => {
  it.each([
    [100, "A"],
    [92, "A"],
    [91, "B"],
    [81, "B"],
    [80, "C"],
    [69, "C"],
    [68.5, "C"],
    [68.4, "D"],
    [55, "D"],
    [54, "E"],
    [39, "E"],
    [38, "F"],
    [21, "F"],
    [20, "G"],
    [1, "G"],
    [-5, "G"],
  ])("rates %s as %s", (sap, band) => {
    expect(sapToBand(sap)).toBe(band);
  });

  it("counts points to C", () => {
    expect(pointsToC(58)).toBe(11);
    expect(pointsToC(69)).toBe(0);
    expect(pointsToC(90)).toBe(0);
  });
});

describe("parseIndicativeCost", () => {
  it.each([
    ["£100 - £350", { low: 100, high: 350 }],
    ["£4,000 - £14,000", { low: 4000, high: 14000 }],
    ["£15 - £30", { low: 15, high: 30 }],
    ["£450", { low: 450, high: 450 }],
    ["Up to £350", { low: 0, high: 350 }],
    ["£1.2k - £2k", { low: 1200, high: 2000 }],
    [120, { low: 120, high: 120 }],
  ])("parses %j", (raw, expected) => {
    expect(parseIndicativeCost(raw)).toEqual(expected);
  });

  it.each([[""], ["n/a"], [null], [undefined], [-5], [{}]])("returns null for %j", (raw) => {
    expect(parseIndicativeCost(raw)).toBeNull();
  });

  it("formats ranges in pounds", () => {
    expect(formatRange({ low: 4000, high: 14000 })).toBe("£4,000–£14,000");
    expect(formatRange({ low: 90, high: 90 })).toBe("£90");
  });
});

describe("measure mapping", () => {
  it("maps every code in the shared table to a known measure", async () => {
    const codes = (await import("../../src/core/measure-codes.json")).default as Record<
      string,
      string
    >;
    const { MEASURES } = await import("../../src/core/measures");
    expect(Object.keys(codes)).toHaveLength(64);
    for (const [n, id] of Object.entries(codes)) {
      expect(MEASURES, `code ${n}`).toHaveProperty(id);
      expect(measureForImprovementNumber(Number(n))).toBe(id);
    }
  });

  it("maps RdSAP improvement numbers to measure families", () => {
    expect(measureForImprovementNumber(5)).toBe("loft_insulation");
    expect(measureForImprovementNumber(6)).toBe("cavity_wall_insulation");
    expect(measureForImprovementNumber(66)).toBe("solid_wall_insulation");
    expect(measureForImprovementNumber(20)).toBe("condensing_boiler");
    expect(measureForImprovementNumber(52)).toBe("heat_pump");
    expect(measureForImprovementNumber(34)).toBe("solar_pv");
    expect(measureForImprovementNumber(999)).toBe("other");
    expect(measureForImprovementNumber(null)).toBe("other");
  });

  it.each([
    ["Air or ground source heat pump with underfloor heating", "heat_pump"],
    ["Flue gas heat recovery device in conjunction with boiler", "flue_gas_heat_recovery"],
    ["Replace single glazed windows with low-E double glazed windows", "double_glazing"],
    ["Secondary glazing to single glazed windows", "secondary_glazing"],
    ["External and cavity wall insulation", "solid_wall_insulation"],
    ["Cavity wall insulation", "cavity_wall_insulation"],
    ["Hot water cylinder thermostat", "hot_water_cylinder_thermostat"],
    ["Insulate hot water cylinder with 80 mm jacket", "hot_water_cylinder_insulation"],
    ["Heating controls (room thermostat and TRVs)", "heating_controls"],
    ["Wind turbine", "wind_turbine"],
    ["Something unexpected", "other"],
  ])("classifies free text %j", (text, id) => {
    expect(measureForText(text)).toBe(id);
  });
});

describe("normal distribution helpers", () => {
  it("matches known CDF values", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1)).toBeCloseTo(0.1587, 3);
  });

  it("handles zero spread as a step", () => {
    expect(probabilityAtLeast(70, 0, 68.5)).toBe(1);
    expect(probabilityAtLeast(68, 0, 68.5)).toBe(0);
  });
});
