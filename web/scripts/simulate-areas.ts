/**
 * Runs the production planner over every below-C private rental in the areas with published
 * figures (data/study/area-snapshots.json) and writes one line of results per area.
 *
 *   npx esbuild scripts/simulate-areas.ts --bundle --platform=node --format=esm --outfile=../.cache/simulate-areas.mjs
 *   node ../.cache/simulate-areas.mjs ../data/study/area-snapshots.json ../data/study/area-plans.json 2026-12-24
 */
import { readFileSync, writeFileSync } from "node:fs";
import { buildPlan } from "../src/core/plan";
import { type ExportedRecommendation, median, toSnapshot } from "./snapshot";

/** Homes with no recommendations are in here too: the planner can't get them to C. */
interface ExportedHome {
  sapCurrent: number;
  lodgedOn: string;
  dwellingType: string | null;
  recommendations: ExportedRecommendation[];
}

/** For one group of below-C homes: how many the planner can get to C, and what it costs. */
export interface PlanSummary {
  homes: number;
  /** Share with a plan inside the cap that is likely (80% or more) to reach C. */
  withinCapShare: number;
  /** Half of the cheapest likely plans cost less than this, whether or not they fit the cap. */
  medianCost: number | null;
}

const [inPath, outPath, today = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
if (!inPath || !outPath)
  throw new Error("usage: simulate-areas <snapshots.json> <out.json> [today]");
const byArea = JSON.parse(readFileSync(inPath, "utf8")) as Record<string, ExportedHome[]>;

const results = Object.entries(byArea).map(([area, homes]) => {
  const plans = homes.map(({ sapCurrent, recommendations, lodgedOn, dwellingType }) =>
    buildPlan(toSnapshot(sapCurrent, recommendations, { lodgedOn, dwellingType }), { today }),
  );
  return {
    area,
    withinCap: plans.filter((p) => p.route === "works-within-cap").length,
    costs: plans.flatMap((p) => (p.cheapest ? [p.cheapest.cost.mid] : [])),
    homes: homes.length,
  };
});

const round = (x: number) => Math.round(x * 10000) / 10000;
const summarise = (groups: typeof results): PlanSummary => {
  const homes = groups.reduce((n, g) => n + g.homes, 0);
  return {
    homes,
    withinCapShare: round(groups.reduce((n, g) => n + g.withinCap, 0) / homes),
    medianCost: median(groups.flatMap((g) => g.costs)),
  };
};
const output = {
  generatedOn: today,
  national: summarise(results),
  areas: results.map((r) => ({ area: r.area, ...summarise([r]) })),
};
writeFileSync(outPath, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Planned ${output.national.homes} homes in ${output.areas.length} areas`);
