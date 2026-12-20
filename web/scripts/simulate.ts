/**
 * Runs the production planner over anonymised private-rental certificates exported by the
 * pipeline (data/study/rental-snapshots.json) and writes aggregate statistics.
 *
 *   npx esbuild scripts/simulate.ts --bundle --platform=node --format=esm --outfile=../.cache/simulate.mjs
 *   node ../.cache/simulate.mjs ../data/study/rental-snapshots.json ../data/study/simulation.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { sapToBand } from "../src/core/bands";
import type { PropertySnapshot, Recommendation } from "../src/core/epc";
import { MEASURES, type MeasureId } from "../src/core/measures";
import { buildPlan, type Route } from "../src/core/plan";

interface ExportedSnapshot {
  sapCurrent: number;
  lodgedOn: string;
  dwellingType: string | null;
  recommendations: Array<Omit<Recommendation, "title" | "typicalSavingGbpPerYear">>;
}

const [inPath, outPath, today = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
if (!inPath || !outPath) throw new Error("usage: simulate <snapshots.json> <out.json> [today]");
const exported = JSON.parse(readFileSync(inPath, "utf8")) as ExportedSnapshot[];

function toSnapshot(e: ExportedSnapshot): PropertySnapshot {
  return {
    certificateNumber: null,
    address: null,
    postcode: null,
    uprn: null,
    lodgedOn: e.lodgedOn,
    sapCurrent: e.sapCurrent,
    sapPotential: null,
    bandCurrent: sapToBand(e.sapCurrent),
    dwellingType: e.dwellingType,
    floorAreaM2: null,
    tenure: "rented-private",
    mainsGas: null,
    features: {
      walls: null,
      roof: null,
      floor: null,
      windows: null,
      mainHeating: null,
      heatingControls: null,
      hotWater: null,
      lighting: null,
      secondaryHeating: null,
    },
    methodology: { schemaType: null, sapVersion: 10.2, isCurrentMethodology: true },
    recommendations: e.recommendations.map((r) => ({
      ...r,
      title: MEASURES[r.measureId as MeasureId]?.name ?? "Other",
      typicalSavingGbpPerYear: null,
    })),
  };
}

function quantile(sorted: number[], q: number): number | null {
  if (sorted.length === 0) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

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
let started = performance.now();

for (const e of exported) {
  const plan = buildPlan(toSnapshot(e), { today });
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
  if (plan.cheapest) {
    cheapestCosts.push(plan.cheapest.cost.mid);
    for (const id of plan.cheapest.measureIds) {
      const m = plan.measures.find((x) => x.id === id)?.measureId ?? "other";
      measureCounts.set(m, (measureCounts.get(m) ?? 0) + 1);
    }
  }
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
};
writeFileSync(outPath, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
