/**
 * Renders the link-preview images (Open Graph, 1200 × 630) shown when a page is shared on
 * LinkedIn, Reddit, WhatsApp and so on. Guide and insights numbers come from the same data
 * files as the pages, so previews never disagree with them.
 *
 *   node scripts/og-images.mjs            (from web/, writes public/og/*.png)
 */
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { AREAS } from "./area-names.ts";
import { ACCENT, BASE_CSS, drawing, INK, logo, MUTED, render, street } from "./brand.mjs";

const out = process.argv[2] ?? "public/og";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const profiles = json("../data/study/guides-profile.json");
const simulation = json("../data/study/simulation.json");
const summary = json("../data/study/study-summary.json");
const gas = json("../data/study/gas-boilers.json");
const evidence = json("src/core/evidence.json");
const areas = json("../data/study/areas.json");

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

function localFigure(code) {
  const { belowCShare } = areas.areas.find((a) => a.area === code);
  return `${pct(belowCShare)} around ${AREAS[code][0]}`;
}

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
    name: "areas",
    title: "How many rentals near you are below EPC C?",
    chips: [
      `${pct(areas.national.belowCShare)} across England and Wales`,
      localFigure(areas.highest.areas[0]),
      localFigure(areas.lowest.areas.at(-1)),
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
  {
    name: "guide-gas-boiler",
    title: "Can a rental with a gas boiler reach EPC C?",
    chips: [
      `Yes: ${pct(gas.cOrAboveShare)} already have`,
      `${pct(simulation.gasBoilers.shareWithinCap)} of the rest can within the cap`,
      "No need to replace a working boiler",
    ],
  },
];

const escapeHtml = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** The map from the local figures page, in the stylesheet's own shades. */
function areaMap() {
  const page = readFileSync("insights/areas/index.html", "utf8");
  const shades = readFileSync("src/client/styles/main.css", "utf8").match(/\.shade-\d \{[^}]*\}/g);
  const [svg] = /<svg class="map__tiles"[\s\S]*?<\/svg>/.exec(page);
  return `<style>
    :root { --ink: ${INK}; --muted: ${MUTED}; --surface-strong: #e9edee; }
    ${shades.join("\n")}
    .map__tiles { position: absolute; right: 60px; top: 39px; width: 414px; height: 552px; }
    .map__tiles rect { fill: var(--shade); stroke: rgb(117 59 21 / 35%); stroke-width: 0.2; }
    .map__tiles text { fill: var(--on-shade); font-size: 4px; font-weight: 600; letter-spacing: 0; text-anchor: middle; }
    .map__ring { display: none; }
  </style>${svg}`;
}

/** Guides show their own drawing, and the local figures their map; other pages show the street. */
function picture(name, type) {
  if (type) return `<div class="art">${drawing(type)}</div>`;
  return name === "areas" ? areaMap() : street;
}

function html({ name, title, chips }) {
  const type = name.startsWith("guide-") ? name.slice("guide-".length) : null;
  const plain = type || name === "areas";
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    ${BASE_CSS}
    body { width: 1200px; height: 630px; ${plain ? "background: #ffffff;" : ""} }
    .street { position: absolute; right: 0; bottom: 0; width: 1200px; }
    .copy { position: absolute; inset: 54px auto auto 64px; width: ${name === "areas" ? 620 : type ? 540 : 720}px; }
    .logo { font-size: 32px; }
    h1 { margin-top: ${plain ? 74 : 42}px; font-size: ${plain ? 58 : 66}px; }
    ul { margin-top: 26px; width: 520px; list-style: none; font-size: ${plain ? 26 : 24}px; line-height: 32px; }
    li { position: relative; padding: 6px 0 6px 36px; }
    li::before { content: ""; position: absolute; left: 4px; top: 11px; width: 9px; height: 17px;
      border: solid ${ACCENT}; border-width: 0 3px 3px 0; transform: rotate(45deg); }
    .art { position: absolute; right: 56px; top: 132px; width: 512px; height: 366px; border-radius: 32px; overflow: hidden; }
    .art img { width: 100%; height: 100%; object-fit: cover; display: block; }
  </style></head><body>
    ${picture(name, type)}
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
