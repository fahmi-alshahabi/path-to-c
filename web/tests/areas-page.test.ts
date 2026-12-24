import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AREA_GRID, AREAS } from "../scripts/area-names";
import {
  type AreaPlans,
  type AreaProfile,
  areaName,
  areasCsv,
  CSV_PATH,
  renderAreas,
  SHADES,
  shade,
  standing,
  withinCapAcross,
} from "../scripts/areas-page";
import { RULES } from "../src/core/rules";

const web = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(web, path), "utf8");
const study = <T>(name: string) => JSON.parse(read(`../data/study/${name}`)) as T;
const profile = study<AreaProfile>("areas.json");
const plans = study<AreaPlans>("area-plans.json");
const page = read("insights/areas/index.html");
const text = page.replace(/\s+/g, " ");
const css = read("src/client/styles/main.css");
const csv = read(join("public", CSV_PATH));

const pct = (share: number) => `${Math.round(share * 100)}%`;
const figures = new Map(profile.areas.map((a) => [a.area, a]));
const plan = new Map(plans.areas.map((p) => [p.area, p]));
const of = (code: string) => {
  const area = figures.get(code);
  if (!area) throw new Error(`No figures for ${code}`);
  return area;
};
const tiles = AREA_GRID.flat().filter((code) => code !== null);
const tooFew = profile.tooFew.map((a) => a.area);

describe("local figures: the page and its data", () => {
  it("the committed page and CSV match the data (run scripts/build-areas.ts)", () => {
    expect(page).toBe(renderAreas(profile, plans));
    expect(csv).toBe(areasCsv(profile, plans));
  });

  it("covers every postcode area once, in the table, on the map and by name", () => {
    const all = [...figures.keys(), ...tooFew].sort();
    expect(all).toHaveLength(105);
    expect(Object.keys(AREAS).sort()).toEqual(all);
    expect([...tiles].sort()).toEqual(all);
    const rows = [...page.matchAll(/<tr id="area-([A-Z]+)" data-area="([A-Z]+)"/g)];
    expect(rows.map((row) => row[1])).toEqual(all);
    expect(rows.every((row) => row[1] === row[2])).toBe(true);
    for (const code of all) expect(page, code).toContain(`href="#area-${code}"`);
  });

  it("every row of the map is the same length", () => {
    expect(new Set(AREA_GRID.map((row) => row.length)).size).toBe(1);
  });

  it("only Central London shares its name between two areas", () => {
    const names = Object.values(AREAS).map(([name]) => name);
    const repeated = names.filter((name, i) => names.indexOf(name) !== i);
    expect(repeated).toEqual(["Central London"]);
  });

  it("the planner looked at every below-C home in every area", () => {
    for (const area of profile.areas) {
      expect(plan.get(area.area)?.homes, area.area).toBe(area.belowC);
      expect(area.belowCShare).toBeCloseTo(area.belowC / area.rentals, 4);
      expect(area.rentals).toBeGreaterThanOrEqual(profile.minRentals);
    }
    for (const area of profile.tooFew) expect(area.rentals).toBeLessThan(profile.minRentals);
  });

  it("each area's three parts add up", () => {
    for (const area of profile.areas) {
      const s = standing(area.belowCShare, plan.get(area.area)?.withinCapShare ?? 0);
      expect(s.atC + s.withinCap + s.notWithinCap, area.area).toBe(100);
      expect(s.withinCap + s.notWithinCap, area.area).toBe(s.belowC);
      expect(Math.min(s.atC, s.withinCap, s.notWithinCap), area.area).toBeGreaterThan(0);
    }
  });

  it("shades each tile by the figure the page shows", () => {
    expect([0.294, 0.296, 0.344, 0.394, 0.444, 0.446, 0.9].map(shade)).toEqual([
      1, 2, 2, 3, 4, 5, 5,
    ]);
    expect(SHADES).toHaveLength(5);
    for (const code of tiles) {
      const area = figures.get(code);
      const expected = area ? shade(area.belowCShare) : 0;
      expect(page, code).toContain(`<a class="shade-${expected}" href="#area-${code}"`);
    }
  });

  it("the codes on the map are easy to read on every shade", () => {
    const token = (name: string) => new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(css)?.[1] ?? "";
    const colour = (value: string) => {
      const name = /var\(--([\w-]+)\)/.exec(value)?.[1];
      return name ? token(name) : value;
    };
    const light = (hex: string) =>
      [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
        const c = Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
        return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      }, 0);
    const rules = [...css.matchAll(/\.shade-\d \{\s*--shade: ([^;]+);\s*--on-shade: ([^;]+);/g)];
    expect(rules).toHaveLength(SHADES.length + 1);
    const fills = rules.map(([, fill = "", ink = ""]) => {
      const [a, b] = [light(colour(fill)), light(colour(ink))];
      expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), fill).toBeGreaterThan(4.5);
      return a;
    });
    // Darker always means more rentals below C. The first rule is the grey for too few homes.
    expect(fills.slice(1)).toEqual(fills.slice(1).sort((a, b) => b - a));
  });
});

describe("local figures: what the page says", () => {
  const [top = "", second = "", third = ""] = profile.highest.areas;
  const [bottom = "", nextLowest = "", thirdLowest = ""] = [...profile.lowest.areas].reverse();

  it("names the areas at each end", () => {
    const shares = profile.areas.map((a) => a.belowCShare);
    expect(of(top).belowCShare).toBe(Math.max(...shares));
    expect(of(bottom).belowCShare).toBe(Math.min(...shares));
    expect(text).toContain(
      `it runs from ${pct(of(bottom).belowCShare)} around ${areaName(bottom)} to ${pct(of(top).belowCShare)} around ${areaName(top)}.`,
    );
    // The sentence says "across north Wales" and "in East London", so those have to be the ones.
    expect([third, thirdLowest]).toEqual(["LL", "E"]);
    expect(text).toContain(
      `The highest shares are around ${areaName(top)} (${pct(of(top).belowCShare)}), around ${areaName(second)} (${pct(of(second).belowCShare)}) and across north Wales (${pct(of("LL").belowCShare)}).`,
    );
    expect(text).toContain(
      `The lowest are around ${areaName(bottom)} (${pct(of(bottom).belowCShare)}), ${areaName(nextLowest)} (${pct(of(nextLowest).belowCShare)}) and in East London (${pct(of("E").belowCShare)}).`,
    );
  });

  it("where most rentals are below C, fewer can get there within the cap", () => {
    expect(profile.highest.belowCShare).toBeGreaterThan(0.5);
    const [high, low] = [profile.highest, profile.lowest].map((e) =>
      withinCapAcross(e.areas, plans),
    );
    expect((low ?? 0) - (high ?? 0)).toBeGreaterThan(0.15);
    expect(text).toContain(`In the ten highest areas, ${pct(high ?? 0)} of the rentals below C`);
    expect(text).toContain(`In the ten lowest, ${pct(low ?? 0)} could.`);
  });

  it("explains the differences only as far as the data does", () => {
    expect(text).toContain("Mostly, it's the homes.");
    expect(text).toContain("explain nearly two-thirds of the differences");
    expect(profile.explainedByMix).toBeGreaterThan(0.6);
    expect(profile.explainedByMix).toBeLessThan(2 / 3);
    expect(text).toContain(
      `make up ${pct(profile.lowest.flatShare)} of rentals in the ten lowest areas, but only ${pct(profile.highest.flatShare)} in the ten highest`,
    );
    expect(profile.lowest.flatShare).toBeGreaterThan(2 * profile.highest.flatShare);
  });

  it("Birmingham and Liverpool really do differ from what their homes suggest", () => {
    const gap = (code: string) => of(code).belowCShare - of(code).expectedShare;
    expect(gap("B")).toBeGreaterThan(2 * of("B").margin);
    expect(gap("L")).toBeLessThan(-2 * of("L").margin);
    expect(text).toContain(
      `expect ${pct(of("B").expectedShare)} of rentals around Birmingham to be below C, but it's ${pct(of("B").belowCShare)}`,
    );
    expect(text).toContain(
      `you'd expect ${pct(of("L").expectedShare)}, and it's ${pct(of("L").belowCShare)}`,
    );
  });

  it("is honest about size, dates and margins", () => {
    expect(profile.areas).toHaveLength(100);
    expect(text).toContain("figures for 100 postcode areas");
    expect([profile.from, profile.to]).toEqual(["2025-06-15", "2026-11-30"]);
    expect(text).toContain("from June 2025 to November 2026");
    expect(text).toContain("could be out by 1 to 6 points either way");
    const margins = profile.areas.map((a) => Math.round(a.margin * 100));
    expect([Math.min(...margins), Math.max(...margins)]).toEqual([1, 6]);
    const { private_rentals_current_methodology: all } =
      study<Record<string, number>>("study-summary.json");
    expect(text).toContain("the total here is a little lower than on our");
    expect(profile.national.rentals / (all ?? 0)).toBeGreaterThan(0.95);
    expect(profile.national.rentals).toBeLessThan(all ?? 0);
    expect(text).toContain(
      "Harrogate (HG), Llandrindod Wells (LD) and Berwick-upon-Tweed (TD) had fewer than 300",
    );
  });

  it("takes the date and the cap from the planner's rules", () => {
    expect(RULES.higherStandardFrom).toBe("2030-10-01");
    expect(text).toContain("from 1&nbsp;October 2030. It isn't law yet.");
    expect(RULES.costCapGbp).toBe(10_000);
    expect(text).toContain("wouldn't have to spend more than £10,000 on a property");
  });

  it("has a description that search results won't cut short", () => {
    const description = /<meta name="description" content="([^"]*)"/.exec(page)?.[1] ?? "";
    expect(description.length).toBeGreaterThan(100);
    expect(description.length).toBeLessThanOrEqual(165);
  });

  it("the CSV has one line for each area, with parts that add up", () => {
    const [header = "", ...lines] = csv.trimEnd().split("\n");
    expect(lines).toHaveLength(profile.areas.length);
    for (const line of lines) {
      const cells = line.match(/"[^"]*"|[^,]+/g) ?? [];
      expect(cells, line).toHaveLength(header.split(",").length);
      const [below = 0, , within = 0, unlikely = 0] = cells.slice(4).map(Number);
      // The first is to one decimal place, and the others are the whole numbers on the page.
      expect(Math.abs(within + unlikely - below), line).toBeLessThan(0.56);
    }
  });
});

describe("local figures: the rest of the site", () => {
  it("links to the page, and its preview image exists", () => {
    for (const from of ["index.html", "insights/index.html", "src/partials/footer.html"]) {
      expect(read(from), from).toContain('href="/insights/areas/"');
    }
    expect(existsSync(join(web, "public/og/areas.png"))).toBe(true);
  });

  it("the home page quotes the same figures", () => {
    const home = read("index.html").replace(/\s+/g, " ");
    const [top = "", bottom = ""] = [profile.highest.areas[0], profile.lowest.areas.at(-1)];
    expect(home).toContain(
      `${pct(profile.national.belowCShare)} of the private rentals assessed since June 2025 are below C. Locally, it runs from ${pct(of(bottom).belowCShare)} around ${areaName(bottom)} to ${pct(of(top).belowCShare)} around ${areaName(top)}.`,
    );
  });
});
