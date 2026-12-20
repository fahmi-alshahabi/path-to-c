/**
 * Backtests the production planner against real before/after EPCs.
 *
 * Input: data/study/backtest-pairs.json from `pathtoc pairs`. Each pair is a home's
 * certificate, the recommended steps that disappeared by its next certificate (taken as
 * installed), and that next certificate's rating. For each pair the planner forecasts the
 * rating after exactly those steps (`forecastWorks`), and the forecast is scored against
 * what the next EPC actually said.
 *
 *   npx esbuild scripts/backtest.ts --bundle --platform=node --format=esm --outfile=../.cache/backtest.mjs
 *   node ../.cache/backtest.mjs ../data/study/backtest-pairs.json ../data/study/backtest.json src/core/evidence.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { ErrorSummary, Evidence } from "../src/core/evidence";
import type { MeasureId } from "../src/core/measures";
import { forecastWorks, UNCERTAINTY } from "../src/core/plan";
import { type ExportedRecommendation, median, toSnapshot } from "./snapshot";

interface Pair {
  sapBefore: number;
  sapAfter: number;
  daysApart: number;
  dwellingType: string | null;
  tenure: string;
  recommendations: ExportedRecommendation[];
  installedSequences: number[];
  clean: boolean;
  confirmed: boolean;
  pvKwpBefore: number | null;
  pvKwpAfter: number | null;
  pvBatteryKwhAfter: number | null;
}

interface Scored {
  pair: Pair;
  measures: MeasureId[];
  inSequence: boolean;
  predicted: number;
  sd: number;
  probabilityC: number;
}

const [pairsPath, outPath, evidencePath] = process.argv.slice(2);
if (!pairsPath || !outPath || !evidencePath) {
  throw new Error("usage: backtest <backtest-pairs.json> <backtest.json> <evidence.json>");
}
const pairs = JSON.parse(readFileSync(pairsPath, "utf8")) as Pair[];
const today = "2026-12-20";
const FACTORS = [0, 0.25, 0.5, 0.75, 1];
const HEATING: ReadonlySet<MeasureId> = new Set([
  "condensing_boiler",
  "heat_pump",
  "storage_heaters",
  "biomass_heating",
  "warm_air_unit",
]);
const RENEWABLES: ReadonlySet<MeasureId> = new Set(["solar_pv", "wind_turbine"]);
const Z90 = 1.6448536;

function score(pair: Pair, slopeFactor: number): Scored {
  const snapshot = toSnapshot(pair.sapBefore, pair.recommendations, {
    dwellingType: pair.dwellingType,
  });
  const forecast = forecastWorks(snapshot, pair.installedSequences, { today }, slopeFactor);
  const installed = new Set(pair.installedSequences);
  const n = installed.size;
  return {
    pair,
    measures: pair.recommendations
      .filter((r) => installed.has(r.sequence))
      .map((r) => r.measureId as MeasureId),
    // Every installed step is in the certificate's order when they are its first n steps.
    inSequence: [...installed].every((s) => s <= n),
    predicted: forecast.expectedSap,
    sd: forecast.sd,
    probabilityC: forecast.probabilityC,
  };
}

const round = (x: number, dp = 2) => Math.round(x * 10 ** dp) / 10 ** dp;

function summarise(rows: readonly Scored[]): ErrorSummary & { mae: number; rmse: number } {
  const errors = rows.map((r) => r.pair.sapAfter - r.predicted);
  const n = errors.length;
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  return {
    n,
    meanError: round(mean(errors)),
    medianAbsError: round(median(errors.map(Math.abs)) ?? 0, 1),
    within90: round(
      mean(rows.map((r) => (Math.abs(r.pair.sapAfter - r.predicted) <= Z90 * r.sd ? 1 : 0))),
    ),
    mae: round(mean(errors.map(Math.abs))),
    rmse: round(Math.sqrt(mean(errors.map((e) => e * e)))),
  };
}

type Group = (r: Scored) => boolean;
const has = (r: Scored, set: ReadonlySet<MeasureId>) => r.measures.some((m) => set.has(m));
const GROUPS: Record<string, Group> = {
  all: () => true,
  inSequence: (r) => r.inSequence,
  outOfOrder: (r) => !r.inSequence,
  outOfOrderHeating: (r) => !r.inSequence && has(r, HEATING) && !has(r, RENEWABLES),
  outOfOrderOther: (r) => !r.inSequence && !has(r, HEATING) && !has(r, RENEWABLES),
  solarPvOnly: (r) => r.measures.length === 1 && r.measures[0] === "solar_pv",
};

const strict = pairs.filter((p) => p.clean && p.confirmed);
const bySetting = FACTORS.map((factor) => {
  const scored = strict.map((p) => score(p, factor));
  const groups = Object.fromEntries(
    Object.entries(GROUPS).map(([name, keep]) => [name, summarise(scored.filter(keep))]),
  );
  return { slopeFactor: factor, groups };
});

// Everything below uses the production setting.
const production = UNCERTAINTY.outOfSequenceSlopeFactor;
const scoredStrict = strict.map((p) => score(p, production));
const scoredAll = pairs.map((p) => score(p, production));

function reliability(rows: readonly Scored[]) {
  const edges = [0, 0.2, 0.5, 0.8, 0.95, 1.000001];
  const hit = (r: Scored) => (r.pair.sapAfter >= 69 ? 1 : 0);
  const brier = rows.reduce((s, r) => s + (r.probabilityC - hit(r)) ** 2, 0) / rows.length;
  const base = rows.reduce((s, r) => s + hit(r), 0) / rows.length;
  const climatology = rows.reduce((s, r) => s + (base - hit(r)) ** 2, 0) / rows.length;
  const bins = edges.slice(0, -1).map((lo, i) => {
    const hi = edges[i + 1] ?? 1;
    const inBin = rows.filter((r) => r.probabilityC >= lo && r.probabilityC < hi);
    return {
      from: lo,
      to: Math.min(1, hi),
      n: inBin.length,
      meanPredicted: inBin.length
        ? round(inBin.reduce((s, r) => s + r.probabilityC, 0) / inBin.length)
        : null,
      observedShareC: inBin.length
        ? round(inBin.reduce((s, r) => s + hit(r), 0) / inBin.length)
        : null,
    };
  });
  return { n: rows.length, brier: round(brier, 3), climatologyBrier: round(climatology, 3), bins };
}

// Solar PV: homes whose only change was the recommended PV, with no PV before.
const pvRows = scoredStrict.filter(
  (r) => GROUPS.solarPvOnly?.(r) && (r.pair.pvKwpBefore ?? 0) === 0,
);
const certUplift = pvRows.map((r) => r.predicted - r.pair.sapBefore);
const actualUplift = pvRows.map((r) => r.pair.sapAfter - r.pair.sapBefore);
const sized = pvRows.filter((r) => (r.pair.pvKwpAfter ?? 0) > 0);
const kwp = sized.map((r) => r.pair.pvKwpAfter ?? 0);
// Least-squares line: actual uplift against installed kWp.
const mx = kwp.reduce((a, b) => a + b, 0) / Math.max(1, kwp.length);
const ys = sized.map((r) => r.pair.sapAfter - r.pair.sapBefore);
const my = ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length);
const sxy = kwp.reduce((s, x, i) => s + (x - mx) * ((ys[i] ?? 0) - my), 0);
const sxx = kwp.reduce((s, x) => s + (x - mx) ** 2, 0);
const pointsPerKwp = sxx > 0 ? sxy / sxx : null;
const solarPv = {
  homes: pvRows.length,
  medianCertificateUplift: round(median(certUplift) ?? 0, 1),
  medianActualUplift: round(median(actualUplift) ?? 0, 1),
  medianInstalledKwp: kwp.length ? round(median(kwp) ?? 0, 1) : null,
  homesWithRecordedKwp: kwp.length,
  shareWithBattery: sized.length
    ? round(sized.filter((r) => (r.pair.pvBatteryKwhAfter ?? 0) > 0).length / sized.length)
    : null,
  pointsPerKwp: pointsPerKwp === null ? null : round(pointsPerKwp, 2),
  interceptPoints: pointsPerKwp === null ? null : round(my - pointsPerKwp * mx, 2),
};

const prodGroups = Object.fromEntries(
  Object.entries(GROUPS).map(([name, keep]) => [name, summarise(scoredStrict.filter(keep))]),
);
const result = {
  generatedOn: today,
  pairs: pairs.length,
  strictPairs: strict.length,
  productionSlopeFactor: production,
  bySlopeFactor: bySetting,
  production: {
    strict: prodGroups,
    allPairs: Object.fromEntries(
      Object.entries(GROUPS).map(([name, keep]) => [name, summarise(scoredAll.filter(keep))]),
    ),
  },
  calibration: {
    strict: reliability(scoredStrict),
    strictWithoutRenewables: reliability(scoredStrict.filter((r) => !has(r, RENEWABLES))),
    inSequence: reliability(scoredStrict.filter((r) => r.inSequence)),
  },
  solarPv,
};
writeFileSync(outPath, `${JSON.stringify(result, null, 2)}\n`);

const pick = (s: ErrorSummary & { mae: number; rmse: number }): ErrorSummary => ({
  n: s.n,
  meanError: s.meanError,
  medianAbsError: s.medianAbsError,
  within90: s.within90,
});
const evidence: Evidence = {
  generatedOn: today,
  source: "Written by web/scripts/backtest.ts (docs/DATA_REPORT.md section 5).",
  backtest: {
    pairs: strict.length,
    inSequence: pick(summarise(scoredStrict.filter(GROUPS.inSequence ?? (() => false)))),
    outOfOrderHeating: pick(
      summarise(scoredStrict.filter(GROUPS.outOfOrderHeating ?? (() => false))),
    ),
  },
  solarPv: {
    homes: solarPv.homes,
    medianCertificateUplift: solarPv.medianCertificateUplift,
    medianActualUplift: solarPv.medianActualUplift,
    medianInstalledKwp: solarPv.medianInstalledKwp,
  },
};
writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`);
console.log(
  JSON.stringify(
    { bySlopeFactor: bySetting, production: prodGroups, calibration: result.calibration, solarPv },
    null,
    1,
  ),
);
