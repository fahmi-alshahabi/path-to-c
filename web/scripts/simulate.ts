/**
 * Runs the production planner over anonymised private-rental certificates exported by the
 * pipeline (data/study/rental-snapshots.json) and writes aggregate statistics.
 *
 *   npx esbuild scripts/simulate.ts --bundle --platform=node --format=esm --outfile=../.cache/simulate.mjs
 *   node ../.cache/simulate.mjs ../data/study/rental-snapshots.json ../data/study/simulation.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { MEASURES } from "../src/core/measures";
import { buildPlan, type Route } from "../src/core/plan";
import { type ExportedRecommendation, quantile, toSnapshot } from "./snapshot";

interface ExportedSnapshot {
  sapCurrent: number;
  lodgedOn: string;
  dwellingType: string | null;
  /** Guide grouping from the pipeline (guides.py), e.g. "terraced-house". */
  group?: string | null;
  era?: string | null;
  /** Main heating includes a boiler on mains gas (gas_boilers.py). */
  gasBoiler?: boolean;
  recommendations: ExportedRecommendation[];
}

interface Tally {
  n: number;
  routes: Record<Route, number>;
  cheapestCosts: number[];
  pointsShort: number[];
  measures: Map<string, number>;
}

const newTally = (): Tally => ({
  n: 0,
  routes: {
    "already-compliant": 0,
    "works-within-cap": 0,
    "works-exceed-cap": 0,
    unreachable: 0,
    "no-recommendations": 0,
  },
  cheapestCosts: [],
  pointsShort: [],
  measures: new Map(),
});

const [inPath, outPath, today = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
if (!inPath || !outPath) throw new Error("usage: simulate <snapshots.json> <out.json> [today]");
const exported = JSON.parse(readFileSync(inPath, "utf8")) as ExportedSnapshot[];

const routes: Record<Route, number> = {
  "already-compliant": 0,
  "works-within-cap": 0,
  "works-exceed-cap": 0,
  unreachable: 0,
  "no-recommendations": 0,
};
const cheapestCosts: number[] = [];
const pointsShort: number[] = [];
const measureCounts = new Map<string, number>();
const byDwelling = new Map<string, { n: number; withinCap: number }>();
const byGroup = new Map<string, Tally>();
const byGroupEra = new Map<string, Tally>();
const gasBoilers = newTally();
/** Of the cheapest plans for homes with a gas boiler: no new main heating, and one job only. */
const gasPlans = { keepBoiler: 0, oneMeasure: 0 };
let started = performance.now();

for (const e of exported) {
  const plan = buildPlan(
    toSnapshot(e.sapCurrent, e.recommendations, {
      lodgedOn: e.lodgedOn,
      dwellingType: e.dwellingType,
    }),
    { today },
  );
  routes[plan.route] += 1;
  pointsShort.push(69 - Math.round(e.sapCurrent));
  const kind =
    (e.dwellingType ?? "Unknown")
      .replace(/^(Mid|End)-terrace /, "Terraced ")
      .split(" ")
      .pop() ?? "Unknown";
  const d = byDwelling.get(kind) ?? { n: 0, withinCap: 0 };
  d.n += 1;
  if (plan.route === "works-within-cap") d.withinCap += 1;
  byDwelling.set(kind, d);
  const cheapestMeasures = (plan.cheapest?.measureIds ?? []).map(
    (id) => plan.measures.find((x) => x.id === id)?.measureId ?? "other",
  );
  if (plan.cheapest) {
    cheapestCosts.push(plan.cheapest.cost.mid);
    for (const m of cheapestMeasures) measureCounts.set(m, (measureCounts.get(m) ?? 0) + 1);
    if (e.gasBoiler) {
      const newHeating = cheapestMeasures.some(
        (m) => MEASURES[m].exclusiveGroup === "main_heating",
      );
      if (!newHeating) gasPlans.keepBoiler += 1;
      if (cheapestMeasures.length === 1) gasPlans.oneMeasure += 1;
    }
  }
  const tallies: Tally[] = e.gasBoiler ? [gasBoilers] : [];
  if (e.group) {
    tallies.push(tallyFor(byGroup, e.group));
    if (e.era) tallies.push(tallyFor(byGroupEra, `${e.group}|${e.era}`));
  }
  for (const t of tallies) {
    t.n += 1;
    t.routes[plan.route] += 1;
    t.pointsShort.push(69 - Math.round(e.sapCurrent));
    if (plan.cheapest) {
      t.cheapestCosts.push(plan.cheapest.cost.mid);
      for (const m of cheapestMeasures) t.measures.set(m, (t.measures.get(m) ?? 0) + 1);
    }
  }
}

function tallyFor(map: Map<string, Tally>, key: string): Tally {
  const tally = map.get(key) ?? newTally();
  map.set(key, tally);
  return tally;
}

function summariseTally(t: Tally, topMeasures = 6) {
  const costs = [...t.cheapestCosts].sort((a, b) => a - b);
  const short = [...t.pointsShort].sort((a, b) => a - b);
  return {
    n: t.n,
    shareWithinCap: t.routes["works-within-cap"] / t.n,
    shareOverCap: t.routes["works-exceed-cap"] / t.n,
    shareUnreachable: t.routes.unreachable / t.n,
    medianCheapestCost: quantile(costs, 0.5),
    medianPointsShort: quantile(short, 0.5),
    measuresInCheapestPlans: [...t.measures.entries()]
      .map(([measure, count]) => ({ measure, share: count / Math.max(1, costs.length) }))
      .sort((a, b) => b.share - a.share)
      .slice(0, topMeasures),
  };
}
const elapsedMs = performance.now() - started;
started = 0;

cheapestCosts.sort((a, b) => a - b);
pointsShort.sort((a, b) => a - b);
const n = exported.length;
const result = {
  generatedOn: today,
  properties: n,
  msPerPlan: n ? elapsedMs / n : null,
  routes,
  shareWithinCap: n ? routes["works-within-cap"] / n : null,
  shareOverCapOrUnreachable: n ? (routes["works-exceed-cap"] + routes.unreachable) / n : null,
  cheapestCost: {
    n: cheapestCosts.length,
    p25: quantile(cheapestCosts, 0.25),
    median: quantile(cheapestCosts, 0.5),
    p75: quantile(cheapestCosts, 0.75),
  },
  pointsShortOfC: { median: quantile(pointsShort, 0.5), p75: quantile(pointsShort, 0.75) },
  measuresInCheapestPlans: [...measureCounts.entries()]
    .map(([measure, count]) => ({ measure, share: count / Math.max(1, cheapestCosts.length) }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 10),
  byDwelling: [...byDwelling.entries()]
    .filter(([, v]) => v.n >= 50)
    .map(([dwelling, v]) => ({ dwelling, n: v.n, shareWithinCap: v.withinCap / v.n })),
  // Homes with a mains gas boiler, for their own guide.
  gasBoilers: {
    ...summariseTally(gasBoilers, 8),
    sharePlansKeepingBoiler: gasPlans.keepBoiler / Math.max(1, gasBoilers.cheapestCosts.length),
    sharePlansWithOneMeasure: gasPlans.oneMeasure / Math.max(1, gasBoilers.cheapestCosts.length),
  },
  // Guide groups (only published with at least 50 simulated homes).
  byGroup: [...byGroup.entries()]
    .filter(([, t]) => t.n >= 50)
    .map(([group, t]) => ({
      group,
      ...summariseTally(t),
      eras: [...byGroupEra.entries()]
        .filter(([key, e]) => key.startsWith(`${group}|`) && e.n >= 50)
        .map(([key, e]) => ({
          era: key.split("|")[1],
          n: e.n,
          shareWithinCap: e.routes["works-within-cap"] / e.n,
          medianCheapestCost: quantile(
            [...e.cheapestCosts].sort((a, b) => a - b),
            0.5,
          ),
        })),
    })),
};
writeFileSync(outPath, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
