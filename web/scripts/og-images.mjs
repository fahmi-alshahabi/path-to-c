/**
 * Renders the link-preview images (Open Graph, 1200 × 630) shown when a page is shared on
 * LinkedIn, Reddit, WhatsApp and so on. Guide and insights numbers come from the same data
 * files as the pages, so previews never disagree with them.
 *
 *   node scripts/og-images.mjs            (from web/, writes public/og/*.png)
 */
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const out = process.argv[2] ?? "public/og";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const profiles = json("../data/study/guides-profile.json");
const simulation = json("../data/study/simulation.json");
const summary = json("../data/study/study-summary.json");
const evidence = json("src/core/evidence.json");

const pct = (x) => `${Math.round(x * 100)}%`;
const gbp = (x) => `£${(Math.round(x / 10) * 10).toLocaleString("en-GB")}`;
const NAMES = {
  "terraced-house": ["terraced house", "Terraced houses"],
  "semi-detached-house": ["semi-detached house", "Semi-detached houses"],
  "detached-house": ["detached house", "Detached houses"],
  flat: ["flat", "Flats"],
  maisonette: ["maisonette", "Maisonettes"],
  bungalow: ["bungalow", "Bungalows"],
};

const images = [
  {
    name: "home",
    eyebrow: "Free planner for landlords in England and Wales",
    title: "The cheapest realistic route to EPC band C",
    chips: ["Uses your own EPC", "Honest odds, not promises", "The £10,000 cap worked out"],
  },
  {
    name: "rules",
    eyebrow: "The 2030 rules, in plain English",
    title: "What landlords must do to meet EPC C",
    chips: ["C on an EPC lodged by 30 Sept 2029", "The £10,000 cost cap", "Exemptions explained"],
  },
  {
    name: "insights",
    eyebrow: "Data insights · 1.1 million EPCs",
    title: "What the register says about getting rentals to C",
    chips: [
      `${pct(summary.private_rentals_below_c_share)} of private rentals are below C`,
      `${pct(simulation.shareWithinCap)} of those can reach C within the cap`,
      `Backtested on ${evidence.backtest.pairs} real before/after EPCs`,
    ],
  },
  {
    name: "guides",
    eyebrow: "Guides by property type",
    title: "How to get a rented home to EPC C",
    chips: ["Terraced, semi, detached", "Flats and maisonettes", "Bungalows"],
  },
  ...profiles.map((p) => {
    const sim = simulation.byGroup.find((s) => s.group === p.group);
    const [singular, plural] = NAMES[p.group];
    return {
      name: `guide-${p.group}`,
      eyebrow: `Guide · ${plural}`,
      title: `How to get a rented ${singular} to EPC C`,
      chips: [
        `${pct(p.belowCShare)} below C`,
        `${pct(sim.shareWithinCap)} can reach C within the cap`,
        `Typical route ${gbp(sim.medianCheapestCost)}`,
      ],
    };
  }),
];

const BANDS = [
  ["A", "92+", "#008054", 34],
  ["B", "81–91", "#19b459", 43],
  ["C", "69–80", "#8dce46", 52],
  ["D", "55–68", "#ffd500", 61],
  ["E", "39–54", "#fcaa65", 70],
  ["F", "21–38", "#ef8023", 79],
  ["G", "1–20", "#e9153b", 88],
];

const escapeHtml = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function html({ eyebrow, title, chips }) {
  const bars = BANDS.map(
    ([band, range, colour, width]) => `
      <div class="row">
        <div class="bar" style="width:${width}%;background:${colour}">
          <span class="range">${range}</span><span class="band">${band}</span>
        </div>
        ${band === "C" ? '<div class="tag tag--plan">72</div>' : ""}
        ${band === "D" ? '<div class="tag tag--now">58</div>' : ""}
      </div>`,
  ).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; }
    body { width: 1200px; height: 630px; font-family: system-ui, "Segoe UI", Roboto, Arial, sans-serif;
      background: #0d5c3c; color: #fff; display: flex; overflow: hidden; }
    .left { flex: 0 0 690px; padding: 56px 40px 48px 64px; display: flex; flex-direction: column; }
    .brand { display: flex; align-items: center; gap: 14px; font-size: 30px; font-weight: 800; }
    .brand svg { width: 52px; height: 52px; }
    .eyebrow { margin-top: 46px; font-size: 24px; font-weight: 700; color: #b9e3cb; letter-spacing: 0.2px; }
    h1 { margin-top: 14px; font-size: ${title.length > 40 ? 46 : 56}px; line-height: 1.08; font-weight: 800; letter-spacing: -0.5px; }
    .chips { margin-top: auto; padding-top: 26px; display: flex; flex-wrap: wrap; gap: 10px; }
    .chip { background: #e4f2ea; color: #08402a; border-radius: 999px; padding: 9px 18px;
      font-size: 21px; font-weight: 700; }
    .url { margin-top: 22px; font-size: 22px; font-weight: 700; color: #f5b301; }
    .right { flex: 1; margin: 48px 48px 48px 0; background: #fff; border-radius: 28px;
      padding: 34px 30px; display: flex; flex-direction: column; justify-content: center; gap: 10px; }
    .row { display: flex; align-items: center; gap: 12px; height: 54px; }
    .bar { height: 100%; border-radius: 6px 0 0 6px; clip-path: polygon(0 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 100%);
      display: flex; align-items: center; justify-content: space-between; padding: 0 28px 0 14px; color: #1b1b1b; }
    .bar .range { font-size: 17px; font-weight: 700; }
    .bar .band { font-size: 30px; font-weight: 900; }
    .tag { margin-left: auto; height: 46px; min-width: 76px; padding: 0 12px 0 26px; display: flex; align-items: center;
      font-size: 26px; font-weight: 900; color: #1b1b1b;
      clip-path: polygon(18px 0, 100% 0, 100% 100%, 18px 100%, 0 50%); }
    .tag--plan { background: #8dce46; }
    .tag--now { background: #ffd500; }
  </style></head><body>
    <div class="left">
      <div class="brand">
        <svg viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#ffffff"/>
          <path d="M21.6 10.4a8 8 0 1 0 0 11.2" fill="none" stroke="#0d5c3c" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M18.6 6.9l3.6 3.4-4 2.6" fill="none" stroke="#f5b301" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        Path to C
      </div>
      <div class="eyebrow">${escapeHtml(eyebrow)}</div>
      <h1>${escapeHtml(title).replaceAll("-", "\u2011")}</h1>
      <div class="chips">${chips.map((c) => `<span class="chip">${escapeHtml(c)}</span>`).join("")}</div>
      <div class="url">path-to-c.path-to-c-web.workers.dev</div>
    </div>
    <div class="right">${bars}</div>
  </body></html>`;
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
});
for (const image of images) {
  await page.setContent(html(image), { waitUntil: "load" });
  await page.screenshot({ path: `${out}/${image.name}.png`, type: "png" });
}
await browser.close();
console.log(`Wrote ${images.length} images to ${out}: ${images.map((i) => i.name).join(", ")}`);
