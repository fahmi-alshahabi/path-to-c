import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { AREAS, REGIONS } from "../../scripts/area-names";
import { alsoFoundBy } from "../../scripts/areas-page";
import { findArea, type NamedArea, plainText } from "../../src/client/area-search";

const areas: NamedArea[] = Object.entries(AREAS).map(([code, [name, places]]) => ({
  code,
  name,
  places: `${places}, ${alsoFoundBy(code)}`.split(", ").filter(Boolean),
}));
const find = (query: string) => findArea(query, areas);
const one = (code: string) => ({ kind: "one", code });

describe("finding an area by postcode", () => {
  it.each([
    ["BS6 5BH", "BS"],
    ["bs65bh", "BS"],
    ["BS6", "BS"],
    [" bs ", "BS"],
    ["B1 1AA", "B"],
    ["b", "B"],
    ["EC1A 1BB", "EC"],
    ["W1A 0AX", "W"],
    ["M1", "M"],
    ["12 Example Terrace, Bristol BS6 5BH", "BS"],
  ])("%s → %s", (query, code) => {
    expect(find(query)).toEqual(one(code));
  });

  it("knows which postcodes are outside England and Wales", () => {
    for (const query of ["EH1 1AA", "BT1", "g2 8dl", "IM1", "Je2"]) {
      expect(find(query), query).toEqual({ kind: "elsewhere" });
    }
  });

  it("doesn't guess at codes that don't exist", () => {
    for (const query of ["QQ1 1AA", "ZZ9", "XX", "123"]) {
      expect(find(query), query).toEqual({ kind: "none" });
    }
  });
});

describe("finding an area by name", () => {
  it.each([
    ["Bristol", "BS"],
    ["bristol", "BS"],
    ["Weston super mare", "BS"],
    ["WESTON-SUPER-MARE", "BS"],
    ["St. Albans", "AL"],
    ["saint albans", "AL"],
    ["Newcastle upon Tyne", "NE"],
    ["Llandudno", "LL"],
    ["Hull", "HU"],
    ["birming", "B"],
  ])("%s → %s", (query, code) => {
    expect(find(query)).toEqual(one(code));
  });

  it("asks which one when a name belongs to several areas", () => {
    expect(find("Newport")).toEqual({ kind: "several", codes: ["NP", "PO", "TF"] });
    expect(find("St Ives")).toEqual({ kind: "several", codes: ["PE", "TR"] });
    const london = find("London");
    expect(london).toMatchObject({ kind: "several" });
    expect(london.kind === "several" && [...london.codes].sort()).toEqual(
      ["E", "EC", "N", "NW", "SE", "SW", "W", "WC"].sort(),
    );
  });

  it("offers a county's own areas", () => {
    expect(find("Kent")).toEqual({ kind: "several", codes: ["CT", "DA", "ME", "TN"] });
    expect(find("cornwall")).toEqual({ kind: "several", codes: ["PL", "TR"] });
    expect(find("Herefordshire")).toEqual(one("HR"));
    for (const [region, codes] of Object.entries(REGIONS)) {
      const found = find(region);
      const answer = found.kind === "several" ? found.codes : [found.kind === "one" && found.code];
      expect([...answer].sort(), region).toEqual(codes.split(" "));
    }
  });

  it("an exact name beats longer names that start with it", () => {
    // Kent isn't Kentish Town, and Bath isn't Bathgate.
    expect(find("Kentish Town")).toEqual(one("NW"));
    expect(find("Bath")).toEqual(one("BA"));
    expect(find("Durham")).toEqual(one("DH"));
  });

  it("says so when there's nothing to find", () => {
    for (const query of ["", "  ", "?!", "xyzzy", "Ed", "a town that isn't there"]) {
      expect(find(query), query).toEqual({ kind: "none" });
    }
  });
});

describe("every area can be found", () => {
  it.each(areas.map((a) => [a.code, a.name]))("%s, %s", (code, name) => {
    expect(find(code)).toEqual(one(code));
    expect(find(`${code}1 1AA`)).toEqual(one(code));
    const byName = find(name);
    expect(
      byName.kind === "several" ? byName.codes : [byName.kind === "one" && byName.code],
    ).toContain(code);
  });

  it("including by every place listed for it", () => {
    for (const { code, places } of areas) {
      for (const place of places) {
        const found = find(place);
        const codes = found.kind === "several" ? found.codes : [found.kind === "one" && found.code];
        expect(codes, `${place} (${code})`).toContain(code);
      }
    }
  });
});

describe("whatever someone types", () => {
  it("never fails, and only ever answers with real areas", () => {
    const known = new Set(areas.map((a) => a.code));
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.string({ unit: "grapheme" })), (query) => {
        const found = find(query);
        if (found.kind === "one") expect(known.has(found.code)).toBe(true);
        if (found.kind === "several") {
          expect(found.codes.length).toBeGreaterThan(1);
          expect(found.codes.every((code) => known.has(code))).toBe(true);
        }
      }),
    );
  });

  it("compares names without accents, dots, apostrophes or capitals", () => {
    expect(plainText("  St. Leonards-on-Sea ")).toBe("st leonards on sea");
    expect(plainText("Ynys Môn")).toBe("ynys mon");
    expect(plainText("Bishop's Stortford")).toBe("bishops stortford");
    expect(plainText("Rhyl & Prestatyn")).toBe("rhyl and prestatyn");
  });
});
