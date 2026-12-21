/**
 * Renders the link-preview images (Open Graph, 1200 × 630) shown when a page is shared on
 * LinkedIn, Reddit, WhatsApp and so on. Guide and insights numbers come from the same data
 * files as the pages, so previews never disagree with them.
 *
 *   node scripts/og-images.mjs            (from web/, writes public/og/*.png)
 */
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { BASE_CSS, drawing, GO, logo, NIGHT, render, SKY, street } from "./brand.mjs";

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
    title: "The cheapest realistic route to EPC band C",
    chips: ["Uses your own EPC", "Honest odds, not promises", "The £10,000 cap worked out"],
  },
  {
    name: "rules",
    title: "What landlords must do to meet EPC C",
    chips: ["C on an EPC lodged by 30 Sept 2029", "The £10,000 cost cap", "Exemptions explained"],
  },
  {
    name: "insights",
    title: "What the register says about getting rentals to C",
    chips: [
      `${pct(summary.private_rentals_below_c_share)} of private rentals are below C`,
      `${pct(simulation.shareWithinCap)} of those can reach C within the cap`,
      `Backtested on ${evidence.backtest.pairs} real before/after EPCs`,
    ],
  },
  {
    name: "guides",
    title: "How to get a rented home to EPC C",
    chips: ["Terraced, semi, detached", "Flats and maisonettes", "Bungalows"],
  },
  ...profiles.map((p) => {
    const sim = simulation.byGroup.find((s) => s.group === p.group);
    const [singular] = NAMES[p.group];
    return {
      name: `guide-${p.group}`,
      title: `How to get a rented ${singular} to EPC C`,
      chips: [
        `${pct(p.belowCShare)} below C`,
        `${pct(sim.shareWithinCap)} can reach C within the cap`,
        `Typical route ${gbp(sim.medianCheapestCost)}`,
      ],
    };
  }),
];

const escapeHtml = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** Guides show their property type; every other page shows the street. */
function html({ name, title, chips }) {
  const type = name.startsWith("guide-") ? name.slice("guide-".length) : null;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    ${BASE_CSS}
    body { width: 1200px; height: 630px; background: ${type ? NIGHT : SKY}; }
    .street { position: absolute; right: 0; bottom: 0; width: 1200px; }
    .copy { position: absolute; inset: 52px auto auto 64px; width: ${type ? 560 : 700}px; }
    .logo { font-size: 34px; }
    h1 { margin-top: ${type ? 56 : 40}px; font-size: ${type ? 60 : 64}px; }
    ul { margin-top: 26px; width: 520px; list-style: none; font-size: ${type ? 27 : 24}px; line-height: 32px; }
    li { position: relative; padding: 6px 0 6px 34px; }
    li::before { content: ""; position: absolute; left: 0; top: 15px; width: 20px; height: 15px; background: ${GO};
      clip-path: polygon(0 0, 60% 0, 100% 50%, 60% 100%, 0 100%); }
    .art { position: absolute; right: 56px; top: 135px; width: 500px; height: 360px; border-radius: 22px; overflow: hidden; }
    .art img { width: 100%; height: 100%; object-fit: cover; display: block; }
  </style></head><body>
    ${type ? `<div class="art">${drawing(type)}</div>` : street}
    <div class="copy">
      ${logo(42)}
      <h1>${escapeHtml(title).replaceAll("-", "\u2011")}</h1>
      <ul>${chips.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>
    </div>
  </body></html>`;
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
await Promise.all(
  images.map(async (image) => {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
    });
    await render(page, html(image), `${out}/${image.name}.png`);
    await page.close();
  }),
);
await browser.close();
console.log(`Wrote ${images.length} images to ${out}: ${images.map((i) => i.name).join(", ")}`);
