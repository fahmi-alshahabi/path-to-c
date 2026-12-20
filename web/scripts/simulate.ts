/**
 * Runs the production planner over anonymised private-rental certificates exported by the
 * pipeline (data/study/rental-snapshots.json) and writes aggregate statistics.
 *
 *   npx esbuild scripts/simulate.ts --bundle --platform=node --format=esm --outfile=../.cache/simulate.mjs
 *   node ../.cache/simulate.mjs ../data/study/rental-snapshots.json ../data/study/simulation.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { buildPlan, type Route } from "../src/core/plan";
import { type ExportedRecommendation, quantile, toSnapshot } from "./snapshot";

interface ExportedSnapshot {
  sapCurrent: number;
  lodgedOn: string;
  dwellingType: string | null;
  /** Guide grouping from the pipeline (guides.py), e.g. "terraced-house". */
  group?: string | null;
  era?: string | null;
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
  }
  if (e.group) {
    const keys: Array<[Map<string, Tally>, string]> = [[byGroup, e.group]];
    if (e.era) keys.push([byGroupEra, `${e.group}|${e.era}`]);
    for (const [map, key] of keys) {
      const t = map.get(key) ?? newTally();
      t.n += 1;
      t.routes[plan.route] += 1;
      t.pointsShort.push(69 - Math.round(e.sapCurrent));
      if (plan.cheapest) {
        t.cheapestCosts.push(plan.cheapest.cost.mid);
        for (const m of cheapestMeasures) t.measures.set(m, (t.measures.get(m) ?? 0) + 1);
      }
      map.set(key, t);
    }
  }
}

function summariseTally(t: Tally) {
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
      .slice(0, 6),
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
