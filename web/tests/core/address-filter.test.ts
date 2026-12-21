import { describe, expect, it } from "vitest";
import { addressMatches } from "../../src/core/address";

describe("addressMatches", () => {
  it.each([
    ["Flat 12, Park House, Bristol", "12", true],
    ["Flat 12, Park House, Bristol", "flat 12", true],
    ["Flat 120, Park House, Bristol", "12", false],
    ["112 Park Road, Bristol", "12", false],
    ["12A Mill Lane, Bristol", "12", true],
    ["12A Mill Lane, Bristol", "12a", true],
    ["12B Mill Lane, Bristol", "12a", false],
    ["12-14 High Street, Bristol", "14", true],
    ["3 Effingham Road, Bristol", "eff", true],
    ["3 Effingham Road, Bristol", "ham", false],
    ["3 Effingham Road, Bristol", "3 effingham", true],
    ["3 Effingham Road, Bristol", "Effingham, 3", true],
    ["3 Effingham Road, Bristol", "4 effingham", false],
    ["Rose Cottage, Mill Lane, Bristol", "rose", true],
    ["Anything, Bristol", "", true],
    ["Anything, Bristol", "  ,  ", true],
  ])("%s ~ %j → %s", (address, query, expected) => {
    expect(addressMatches(address, query)).toBe(expected);
  });
});
