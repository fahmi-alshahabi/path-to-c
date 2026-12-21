/**
 * Prints the live site's usage counts (ADR-013): page views, searches, plans and errors per
 * day, where visitors came from, and the most viewed pages.
 *
 *   node scripts/stats.mjs [days] [base URL]      (default: the last 14 days, live site)
 *
 * Needs STATS_TOKEN in the environment. scripts/env.ps1 loads it from .secrets/stats_token.txt.
 */
const days = Number(process.argv[2] ?? 14);
const base = (process.argv[3] ?? "https://path-to-c.path-to-c-web.workers.dev").replace(/\/$/, "");
const token = process.env.STATS_TOKEN;

if (!token) {
  console.error("STATS_TOKEN isn't set. Run `. .\\scripts\\env.ps1` from the project root first.");
  process.exit(1);
}

const res = await fetch(`${base}/api/stats?days=${days}`, {
  headers: { Authorization: `Bearer ${token}`, "X-No-Count": "1" },
});
if (!res.ok) {
  console.error(`The stats request failed: HTTP ${res.status} ${await res.text()}`);
  process.exit(1);
}
const { since, rows } = await res.json();

const COLUMNS = ["Page views", "Example plan", "Searches", "No results", "Plans", "Errors"];
const perDay = new Map();
const sources = new Map();
const pages = new Map();
const feedback = new Map();
const bump = (map, key, n) => map.set(key, (map.get(key) ?? 0) + n);

for (const { day, event, count } of rows) {
  const totals = perDay.get(day) ?? Object.fromEntries(COLUMNS.map((c) => [c, 0]));
  perDay.set(day, totals);
  if (event.startsWith("view:")) {
    totals["Page views"] += count;
    if (event === "view:/plan/?example") totals["Example plan"] += count;
    bump(pages, event.slice("view:".length), count);
  } else if (event.startsWith("from:")) {
    bump(sources, event.slice("from:".length), count);
  } else if (event === "search") totals.Searches += count;
  else if (event === "search:empty") totals["No results"] += count;
  else if (event === "plan") totals.Plans += count;
  else if (event.startsWith("error:")) totals.Errors += count;
  else if (event.startsWith("useful:")) bump(feedback, event.slice("useful:".length), count);
}

function table(headers, body) {
  const widths = headers.map((h, i) => Math.max(h.length, ...body.map((r) => String(r[i]).length)));
  const line = (cells) =>
    cells
      .map((cell, i) =>
        i === 0 ? String(cell).padEnd(widths[i]) : String(cell).padStart(widths[i]),
      )
      .join("  ");
  console.log(line(headers));
  console.log(widths.map((w) => "-".repeat(w)).join("  "));
  for (const row of body) console.log(line(row));
}

console.log(`Path to C usage since ${since} (UTC days, ${base})\n`);
if (rows.length === 0) {
  console.log("No counts yet.");
  process.exit(0);
}

const dayList = [...perDay.keys()].sort();
const total = Object.fromEntries(COLUMNS.map((c) => [c, 0]));
for (const day of dayList) for (const c of COLUMNS) total[c] += perDay.get(day)[c];
table(
  ["Day", ...COLUMNS],
  [
    ...dayList.map((day) => [day, ...COLUMNS.map((c) => perDay.get(day)[c])]),
    ["Total", ...COLUMNS.map((c) => total[c])],
  ],
);

const sorted = (map) => [...map.entries()].sort((a, b) => b[1] - a[1]);
console.log(
  '\nWhere visitors came from ("share-page" is the LinkedIn share links; clicks within the site aren\'t counted)\n',
);
table(["Source", "Visits"], sorted(sources));
console.log("\nMost viewed pages\n");
table(["Page", "Views"], sorted(pages).slice(0, 12));

if (feedback.size > 0) {
  const line = (label, yes, no) => {
    const share = yes + no > 0 ? ` (${Math.round((100 * yes) / (yes + no))}% yes)` : "";
    console.log(`${label.padEnd(16)}  ${yes} yes, ${no} no${share}`);
  };
  const n = (key) => feedback.get(key) ?? 0;
  console.log('\n"Was this plan useful?"\n');
  line("Real properties", n("yes"), n("no"));
  line("Example plan", n("yes:example"), n("no:example"));
}
