/**
 * Robustness sweep against the live site: real postcode searches and certificates through
 * the production API, each run through the production planner, with sanity checks on every
 * number a visitor would see. Prints aggregates and failures only, never addresses.
 *
 *   npx esbuild scripts/live-sweep.ts --bundle --platform=node --format=esm --outfile=../.cache/live-sweep.mjs
 *   node ../.cache/live-sweep.mjs https://path-to-c.path-to-c-web.workers.dev
 */
import type { PropertySnapshot } from "../src/core/epc";
import { buildPlan, type PlanResult } from "../src/core/plan";

const base = process.argv[2] ?? "https://path-to-c.path-to-c-web.workers.dev";
const today = new Date().toISOString().slice(0, 10);
const PAUSE_MS = 2200; // stays under the API's 30 requests a minute per visitor

const POSTCODES = [
  "BS6 5BH",
  "BS3 4LQ",
  "M14 5RL",
  "M20 2RN",
  "B29 6BD",
  "LS6 1DS",
  "NE6 5QD",
  "L15 3HJ",
  "S11 8YA",
  "NG7 2DS",
  "OX4 1EY",
  "CB1 3HA",
  "PL4 6AB",
  "EX4 4QJ",
  "YO10 3BP",
  "LE2 1AA",
  "CV5 6BS",
  "HU5 2LA",
  "CF24 4HQ",
  "SA1 6HG",
  "LL57 2EW",
  "N16 7UJ",
  "SE15 4QN",
  "E17 7JS",
  "TR1 3JH",
  "BN2 9PH",
  "SO17 2DA",
  "DH1 4NL",
  "LA1 4XJ",
  "NR2 3NB",
  // Outside England and Wales, and an invalid code: should fail politely.
  "EH1 1YZ",
  "BT7 1NN",
  "ZZ1 1ZZ",
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(path: string): Promise<{ status: number; body: unknown }> {
  await sleep(PAUSE_MS);
  const res = await fetch(base + path, {
    // Left out of the usage counts (ADR-013).
    headers: { Accept: "application/json", "X-No-Count": "1" },
  });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

const finite = (x: unknown) => typeof x === "number" && Number.isFinite(x);
const problems: string[] = [];
const check = (ok: boolean, what: string) => {
  if (!ok) problems.push(what);
};

function checkPlan(plan: PlanResult, id: string): void {
  check(finite(plan.effectiveSap), `${id}: effectiveSap not finite`);
  check(plan.maxProbability >= 0 && plan.maxProbability <= 1, `${id}: maxProbability out of range`);
  for (const [name, option] of [
    ["cheapest", plan.cheapest],
    ["safer", plan.safer],
    ["bestWithinCap", plan.bestWithinCap],
  ] as const) {
    if (!option) continue;
    check(finite(option.expectedSap), `${id}: ${name}.expectedSap`);
    check(finite(option.sd) && option.sd > 0, `${id}: ${name}.sd`);
    check(option.probabilityC >= 0 && option.probabilityC <= 1, `${id}: ${name}.probabilityC`);
    const { low, mid, high } = option.cost;
    check(low >= 0 && low <= mid && mid <= high, `${id}: ${name}.cost order ${low}/${mid}/${high}`);
    check(option.capCounted.mid <= option.cost.mid + 1e-6, `${id}: ${name}.capCounted > cost`);
    check(option.candidateIds.length > 0, `${id}: ${name} has no measures`);
  }
  if (plan.route === "works-within-cap")
    check(plan.cheapest?.withinCap === true, `${id}: route/cap mismatch`);
  for (const line of plan.measures) {
    check(
      line.cost.low >= 0 && line.cost.low <= line.cost.high,
      `${id}: measure ${line.sequence} cost`,
    );
    check(line.uplift === null || finite(line.uplift), `${id}: measure ${line.sequence} uplift`);
  }
}

const outward = (postcode: string) => postcode.split(" ")[0] ?? postcode;
const tally = new Map<string, number>();
const bump = (key: string) => tally.set(key, (tally.get(key) ?? 0) + 1);

for (const postcode of POSTCODES) {
  const search = await get(`/api/epc/search?postcode=${encodeURIComponent(postcode)}`);
  const results = (search.body as { results?: Array<{ certificateNumber: string }> } | null)
    ?.results;
  if (search.status !== 200 || !results) {
    const code = (search.body as { error?: { code?: string } } | null)?.error?.code ?? "none";
    bump(`search ${search.status} ${code}`);
    console.log(`${outward(postcode).padEnd(5)} search -> ${search.status} ${code}`);
    continue;
  }
  bump(results.length ? "search ok" : "search empty");
  const picks =
    results.length > 1 ? [results[0], results[Math.floor(results.length / 2)]] : results;
  for (const hit of picks) {
    if (!hit) continue;
    const cert = await get(`/api/epc/certificate/${encodeURIComponent(hit.certificateNumber)}`);
    if (cert.status !== 200) {
      const code = (cert.body as { error?: { code?: string } } | null)?.error?.code ?? "none";
      bump(`certificate ${cert.status} ${code}`);
      problems.push(
        `${outward(postcode)} certificate ${hit.certificateNumber} -> ${cert.status} ${code}`,
      );
      continue;
    }
    const snapshot = cert.body as PropertySnapshot;
    const id = `${outward(postcode)} ${hit.certificateNumber}`;
    try {
      const plan = buildPlan(snapshot, { today });
      checkPlan(plan, id);
      bump(`route ${plan.route}`);
      bump(snapshot.methodology.isCurrentMethodology ? "method current" : "method older");
      bump(`compliance ${plan.compliance.status}`);
      if (snapshot.recommendations.length === 0) bump("no recommendations");
      if (plan.measures.some((m) => m.status === "no-rating")) bump("has unrated recommendations");
      console.log(
        `${outward(postcode).padEnd(5)} SAP ${String(snapshot.sapCurrent).padStart(3)} ${snapshot.methodology.isCurrentMethodology ? "new" : "old"} recs ${snapshot.recommendations.length} -> ${plan.route}`,
      );
    } catch (error) {
      problems.push(`${id}: buildPlan threw ${(error as Error).message}`);
    }
  }
}

console.log("\nTotals:");
for (const [key, n] of [...tally.entries()].sort()) console.log(`  ${key}: ${n}`);
console.log(`\nProblems: ${problems.length}`);
for (const p of problems) console.log(`  ${p}`);
