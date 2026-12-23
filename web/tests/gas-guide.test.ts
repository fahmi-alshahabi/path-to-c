import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  type GasBoilerProfile,
  type GasBoilerSimulation,
  renderGasGuide,
  standing,
} from "../scripts/gas-guide";
import { RULES } from "../src/core/rules";

const web = join(import.meta.dirname, "..");
const study = <T>(name: string) =>
  JSON.parse(readFileSync(join(web, "..", "data", "study", name), "utf8")) as T;
const profile = study<GasBoilerProfile>("gas-boilers.json");
const sim = study<{ gasBoilers: GasBoilerSimulation }>("simulation.json").gasBoilers;
const read = (path: string) => readFileSync(join(web, path), "utf8");
const page = read("guides/gas-boiler/index.html");
const text = page.replace(/\s+/g, " ");
const spread = (shares: number[]) => Math.max(...shares) - Math.min(...shares);

describe("gas boiler guide", () => {
  it("the committed page matches the data (run scripts/build-guides.ts)", () => {
    expect(page).toBe(renderGasGuide(profile, sim));
  });

  it("has its drawing and link-preview image", () => {
    expect(existsSync(join(web, "public/img/types/gas-boiler.svg"))).toBe(true);
    expect(existsSync(join(web, "public/og/guide-gas-boiler.png"))).toBe(true);
  });

  it("splits every gas-heated rental into four parts", () => {
    const { atC, withinCap, overCap, outOfReach } = standing(profile, sim);
    expect(atC + withinCap + overCap + outOfReach).toBeCloseTo(1, 6);
  });

  it("only says in words what the data still shows", () => {
    const { atC, withinCap } = standing(profile, sim);
    expect(text).toContain("Two in three already have.");
    expect(Math.abs(atC - 2 / 3)).toBeLessThan(0.03);
    expect(text).toContain("Most of the others can likely get there");
    expect(sim.shareWithinCap).toBeGreaterThan(0.5);
    expect(text).toContain("Almost nine in ten");
    expect(atC + withinCap).toBeGreaterThan(0.85);
    expect(atC + withinCap).toBeLessThan(0.9);
    expect(text).toContain("Nearly half of these plans");
    expect(sim.sharePlansWithOneMeasure).toBeGreaterThan(0.44);
    expect(sim.sharePlansWithOneMeasure).toBeLessThan(0.5);
    expect(text).toContain("A new boiler is rarely part of the answer");
    expect(sim.sharePlansKeepingBoiler).toBeGreaterThan(0.9);
    expect(text).toContain("only a few points short");
    expect(profile.medianPointsShort).toBeLessThanOrEqual(5);
  });

  it("compares gas with other heating fairly in every property type", () => {
    expect(text).toContain("In every property type, rentals with a gas boiler are more likely");
    expect(profile.types).toHaveLength(6);
    for (const t of profile.types) {
      expect(t.cOrAboveShare, t.group).toBeGreaterThan(t.otherHeating.cOrAboveShare);
    }
    expect(text).toContain("Age makes a bigger difference");
    const byAge = spread(profile.eras.map((e) => e.cOrAboveShare));
    expect(byAge).toBeGreaterThan(spread(profile.types.map((t) => t.cOrAboveShare)));
    for (const t of profile.types) {
      expect(byAge, t.group).toBeGreaterThan(t.cOrAboveShare - t.otherHeating.cOrAboveShare);
    }
  });

  it("takes its dates and the cap from the planner's rules", () => {
    expect(RULES.legacyRouteLastDay).toBe("2029-09-30");
    expect(text).toContain("Reach C on today's rating by 30 September 2029");
    expect(text).toContain("from 1 October 2030");
    expect(text).toContain("on or after 1 October 2025");
    expect(text).toContain("£11,000 of work would take £3,500 of it");
  });

  it("has a description that search results won't cut short", () => {
    const description = /<meta name="description" content="([^"]*)"/.exec(page)?.[1] ?? "";
    expect(description.length).toBeGreaterThan(100);
    expect(description.length).toBeLessThanOrEqual(165);
  });

  it("is linked from the pages where landlords ask about gas boilers", () => {
    for (const from of [
      "index.html",
      "rules/index.html",
      "insights/index.html",
      "guides/index.html",
      "src/partials/footer.html",
    ]) {
      expect(read(from), from).toContain('href="/guides/gas-boiler/"');
    }
  });

  it("the insights page quotes the same comparison with other heating", () => {
    const insights = read("insights/index.html").replace(/\s+/g, " ");
    const pct = (share: number) => `${Math.round(share * 100)}%`;
    expect(insights).toContain(
      `${pct(profile.cOrAboveShare)} of private rentals with a mains gas boiler are at C or above, against ${pct(profile.otherHeating.cOrAboveShare)} of those heated another way`,
    );
  });
});
