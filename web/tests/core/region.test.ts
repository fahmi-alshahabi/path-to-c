import { describe, expect, it } from "vitest";
import { searchErrorMessage } from "../../src/client/search-errors";
import { registerRegion } from "../../src/core/postcode";

describe("registerRegion", () => {
  it.each([
    ["BS1 4DJ", "england-wales"],
    ["CF24 4HQ", "england-wales"],
    ["GU1 1AA", "england-wales"],
    ["G12 8QQ", "scotland"],
    ["EH1 1YZ", "scotland"],
    ["TD1 1AA", "scotland"],
    ["TD15 1AA", "england-wales"],
    ["BT7 1NN", "northern-ireland"],
    ["JE2 3AB", "crown-dependency"],
  ])("%s → %s", (postcode, region) => {
    expect(registerRegion(postcode)).toBe(region);
  });
});

describe("searchErrorMessage", () => {
  it("explains that Scotland and Northern Ireland use other registers", () => {
    expect(searchErrorMessage("not_found", "EH1 1YZ", null)).toMatch(/Scottish EPC Register/);
    expect(searchErrorMessage("not_found", "BT7 1NN", null)).toMatch(/Northern Ireland/);
  });

  it("suggests checking the postcode in England and Wales", () => {
    expect(searchErrorMessage("not_found", "BS1 4DJ", null)).toMatch(
      /couldn't find any EPCs for BS1 4DJ/,
    );
  });

  it("passes other errors through", () => {
    expect(searchErrorMessage("upstream_busy", "BS1 4DJ", "The register is busy.")).toBe(
      "The register is busy. ",
    );
    expect(searchErrorMessage("not_configured", "BS1 4DJ", null)).toMatch(/isn't switched on/);
  });
});
