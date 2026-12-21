/**
 * Renders ready-to-post images for LinkedIn and Reddit (1080 × 1350, portrait) into
 * docs/launch/:
 *   - launch-plan.png: the live example plan on a phone, with what the planner does;
 *   - backtest.png: did homes reach C as often as the planner said? (the data post).
 * The phone screenshot comes from the live site. The chart and figures read the same results
 * files as the site, so the images never disagree with it.
 *
 * It also writes README.md there, with alt text for each image built from the same figures.
 *
 *   node scripts/post-images.mjs [site URL] [output dir]      (from web/)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { ACCENT, BASE_CSS, INK, LINE, logo, MUTED, render, street } from "./brand.mjs";

const site = (process.argv[2] ?? "https://path-to-c.path-to-c-web.workers.dev").replace(/\/$/, "");
const out = process.argv[3] ?? "../docs/launch";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const evidence = json("src/core/evidence.json");
const calibration = json("../data/study/backtest.json").calibration.inSequence;
const summary = json("../data/study/study-summary.json");

const pct = (x) => `${Math.round(x * 100)}%`;
const escapeHtml = (s) =>
  String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

// The chart's two shades of one green are checked for colour-blind separation; the lighter
// one carries direct labels, as it's below 3:1 on white.
const PREDICTED = "#5cc68c";
const ACTUAL = ACCENT;
const INK_2 = MUTED;
const GRID = LINE;

function page(body, css) {
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><style>
    ${BASE_CSS}
    body { width: 1080px; height: 1350px; padding: 64px 72px 0; }
    .logo { font-size: 38px; }
    h1 { margin-top: 38px; font-size: 80px; }
    .lead { margin-top: 20px; font-size: 32px; line-height: 1.38; color: ${MUTED}; text-wrap: balance; }
    ${css}
  </style></head><body>${logo(48)}${body}</body></html>`;
}

function launchPlan(screenshot) {
  const points = [
    ["Starts from your real EPC", "Search a postcode."],
    ["Honest odds", "Checked against real before and after EPCs."],
    ["Free and independent", "No sign-up, no commissions."],
  ];
  return page(
    `<h1>Is your rental on track for EPC&nbsp;C?</h1>
     <p class="lead">The cheapest upgrades likely to get it there before the 2029 cut-off.</p>
     ${street}
     <div class="phone"><img alt="" src="data:image/png;base64,${screenshot}"></div>
     <ul>${points.map(([title, text]) => `<li><b>${escapeHtml(title)}</b>${escapeHtml(text)}</li>`).join("")}</ul>`,
    `.street { position: absolute; right: 0; bottom: 0; width: 1240px; }
     .phone { position: absolute; left: 72px; top: 490px; width: 424px; height: 940px; border: 12px solid #15191b;
       border-radius: 54px; overflow: hidden; background: #fff; box-shadow: 0 40px 80px -20px rgb(21 25 27 / 40%); }
     .phone img { display: block; width: 100%; }
     ul { position: absolute; left: 560px; top: 512px; width: 450px; list-style: none; display: grid; gap: 24px;
       font-size: 28px; line-height: 1.32; }
     b { display: block; color: ${INK}; font-size: 31px; font-weight: 600; letter-spacing: -0.02em; }`,
  );
}

function binLabel({ from, to }) {
  if (from === 0) return `Under ${pct(to)}`;
  if (to === 1) return `${pct(from)} or more`;
  return `${Math.round(from * 100)}–${pct(to)}`;
}

/** A dumbbell chart: the planner's average predicted chance against the share that reached C. */
function dumbbell(bins) {
  const width = 864;
  const left = 236;
  const right = 744;
  const top = 58;
  const row = 76;
  const height = top + row * bins.length + 50;
  const x = (p) => left + (right - left) * p;
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map(
      (p) => `<line x1="${x(p)}" x2="${x(p)}" y1="${top - 8}" y2="${top + row * bins.length}"
        stroke="${GRID}" stroke-width="2"/>
      <text x="${x(p)}" y="${top + row * bins.length + 38}" text-anchor="middle"
        font-size="22" fill="${INK_2}">${pct(p)}</text>`,
    )
    .join("");
  const rows = bins
    .map((bin, i) => {
      const y = top + row * i + row / 2;
      const p = x(bin.meanPredicted);
      const a = x(bin.observedShareC);
      return `<g>
        <text x="0" y="${y - 6}" font-size="25" font-weight="700" fill="${INK}">${binLabel(bin)}</text>
        <text x="0" y="${y + 24}" font-size="21" fill="${INK_2}">${bin.n} homes</text>
        <line x1="${p}" x2="${a}" y1="${y}" y2="${y}" stroke="${PREDICTED}" stroke-width="6" stroke-linecap="round"/>
        <circle cx="${p}" cy="${y}" r="12" fill="#ffffff" stroke="${PREDICTED}" stroke-width="5"/>
        <circle cx="${a}" cy="${y}" r="14" fill="${ACTUAL}" stroke="#ffffff" stroke-width="3"/>
        <text x="${p - 24}" y="${y + 8}" text-anchor="end" font-size="23" fill="${INK_2}">${pct(bin.meanPredicted)}</text>
        <text x="${a + 26}" y="${y + 8}" font-size="25" font-weight="800" fill="${INK}">${pct(bin.observedShareC)}</text>
      </g>`;
    })
    .join("");
  const legend = `<g font-size="22" fill="${INK}">
      <circle cx="12" cy="18" r="10" fill="#ffffff" stroke="${PREDICTED}" stroke-width="5"/>
      <text x="32" y="26">Planner's predicted chance of C</text>
      <circle cx="430" cy="18" r="12" fill="${ACTUAL}"/>
      <text x="452" y="26">Share that actually reached C</text>
    </g>`;
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"
    role="img" xmlns="http://www.w3.org/2000/svg">${legend}${grid}${rows}</svg>`;
}

function backtest() {
  const inOrder = evidence.backtest.inSequence;
  const confident = calibration.bins.find((b) => b.from === 0.8 && b.to === 0.95);
  if (!confident) throw new Error("No 80–95% calibration bin in backtest.json");
  const reachedAll = Math.round(confident.observedShareC * confident.n);
  const neverOver = calibration.bins.every((b) => b.observedShareC >= b.meanPredicted);
  if (!neverOver) throw new Error("A bin over-promised: rewrite the caption before posting.");
  const tiles = [
    [`${inOrder.medianAbsError} point`, "median error in the predicted EPC rating"],
    [pct(inOrder.within90), "landed inside the planner's 90% range"],
    [`${reachedAll} of ${confident.n}`, "homes given an 80–95% chance reached C"],
  ];
  return page(
    `<h1>I tested my EPC planner against reality</h1>
     <p class="lead">${inOrder.n} homes did their EPC's first recommended steps, in order. The
       planner forecast each new EPC from the old one.</p>
     <div class="tiles">${tiles
       .map(([n, text]) => `<div class="tile"><b>${escapeHtml(n)}</b>${escapeHtml(text)}</div>`)
       .join("")}</div>
     <div class="card">
       <h2>Did homes reach C as often as the planner said?</h2>
       ${dumbbell(calibration.bins)}
       <p class="caption">In every group, at least as many homes reached C as predicted. It errs
         on the cautious side.</p>
     </div>
     <p class="source">Data: EPC register, ${(summary.certificates / 1e6).toFixed(1)} million
       certificates (2025–26) · github.com/fahmi-alshahabi/path-to-c</p>`,
    `h1 { font-size: 68px; }
     .lead { font-size: 30px; }
     .tiles { margin-top: 26px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px; }
     .tile { font-size: 25px; line-height: 1.28; }
     .tile b { display: block; margin-bottom: 4px; font-size: 56px; font-weight: 600; line-height: 1.05; letter-spacing: -0.035em; color: ${ACCENT}; }
     .card { margin-top: 28px; background: #fff; color: ${INK}; border-radius: 32px; padding: 30px 36px 26px; box-shadow: 0 30px 60px -30px rgb(21 25 27 / 25%); }
     .card h2 { font-size: 31px; font-weight: 600; line-height: 1.2; letter-spacing: -0.024em; margin-bottom: 18px; }
     .card svg { display: block; font-family: "Inter"; letter-spacing: -0.012em; }
     .caption { margin-top: 8px; font-size: 25px; line-height: 1.35; color: ${INK_2}; }
     .source { margin-top: 20px; font-size: 21px; line-height: 1.4; }`,
  );
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

// The phone screenshot: the live example plan, kept out of the usage counts.
const phone = await browser.newPage({
  // A tall Android phone's viewport (412 × 915), so the plan's summary shows on screen.
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 2,
  isMobile: true,
  // The rating pointer slides into place; the picture needs it already there.
  reducedMotion: "reduce",
  hasTouch: true,
  extraHTTPHeaders: { "X-No-Count": "1" },
});
await phone.route("**/api/visit", (route) => route.abort());
await phone.goto(`${site}/plan/?example=terrace`);
const glance = phone.getByText("Cheapest likely route to C").first();
await glance.waitFor();
const screenshot = (await phone.screenshot({ type: "png" })).toString("base64");
const summaryText = (await glance.locator("xpath=..").innerText())
  .replace(/\s*See the plan\s*↓?\s*$/, "")
  .replace(/route to C\s*\n\s*/, "route to C: ")
  .replace(/\s*\n\s*/g, ". ")
  .replace(/\.\./g, ".");

const canvas = await browser.newPage({
  viewport: { width: 1080, height: 1350 },
  deviceScaleFactor: 1,
});
for (const [name, html] of [
  ["launch-plan", launchPlan(screenshot)],
  ["backtest", backtest()],
]) {
  await render(canvas, html, `${out}/${name}.png`);
}
await browser.close();

// Alt text for each image. LinkedIn allows 300 characters.
const inOrder = evidence.backtest.inSequence;
const alts = {
  "launch-plan": `Path to C on a phone, showing an example plan for a fictitious terraced house in Bristol rated D. ${summaryText}`,
  backtest: `Chart of ${inOrder.n} homes in ${calibration.bins.length} groups by the planner's predicted chance of band C. In every group, at least as many reached C as predicted. Predicted vs reached: ${calibration.bins
    .map((b) => `${pct(b.meanPredicted)} vs ${pct(b.observedShareC)}`)
    .join(
      ", ",
    )}. Median error ${inOrder.medianAbsError} point; ${pct(inOrder.within90)} inside the 90% range.`,
};
for (const [name, alt] of Object.entries(alts)) {
  if (alt.length > 300)
    console.warn(`Alt text for ${name} is ${alt.length} characters; LinkedIn allows 300.`);
}
writeFileSync(
  `${out}/README.md`,
  `# Images for posts

Portrait images (1080 × 1350, the size LinkedIn shows largest in the feed), made by
\`web/scripts/post-images.mjs\` on ${new Date().toISOString().slice(0, 10)} from the live site and the
study's results files. Re-run it from \`web/\` after a data refresh or a design change.

Add the alt text when you post (LinkedIn: "Alt text" under the image), so screen-reader users
get the same information.

## launch-plan.png

For the launch post. Alt text:

> ${alts["launch-plan"]}

## backtest.png

For the "I tested my planner against reality" data post. Alt text:

> ${alts.backtest}
`,
);
console.log(`Wrote launch-plan.png, backtest.png and README.md (alt text) to ${out}`);
