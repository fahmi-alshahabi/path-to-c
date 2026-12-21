/** The brand's parts for rendered images: colours, typeface, logo and drawings. */
import { readFileSync } from "node:fs";

export const NIGHT = "#0d2f3a";
export const NIGHT_SOFT = "#17444f";
export const ON_NIGHT = "#d3e2e3";
export const GO = "#9ad750";
export const INK = "#0f272f";
export const BODY = "#344a51";
export const WASH = "#f4f5ef";
export const SKY = "linear-gradient(#0d2f3a 0%, #1b4e5b 62%, #2f6874 100%)";

const font = readFileSync("public/fonts/rethink-sans-v1.woff2").toString("base64");

export const BASE_CSS = `@font-face { font-family: "Rethink Sans"; font-weight: 400 800;
    src: url(data:font/woff2;base64,${font}) format("woff2"); }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Rethink Sans", sans-serif; color: ${ON_NIGHT}; overflow: hidden; position: relative; }
  h1 { color: #ffffff; font-weight: 700; line-height: 1.04; letter-spacing: -0.028em; text-wrap: balance; }
  .street { overflow: visible; }
  .logo { display: flex; align-items: center; gap: 16px; color: #ffffff; font-weight: 700; letter-spacing: -0.02em; }`;

export const logo = (height) =>
  `<div class="logo"><svg height="${height}" viewBox="0 0 44 32"><path d="M4 0h24.5L44 16 28.5 32H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4z" fill="${GO}"/><path d="M23 10.6a7.6 7.6 0 1 0 0 10.8" fill="none" stroke="${NIGHT}" stroke-width="4.6" stroke-linecap="round"/></svg>Path to C</div>`;

export const street = readFileSync("src/partials/street.html", "utf8");

export const drawing = (name) =>
  `<img alt="" src="data:image/svg+xml;base64,${readFileSync(`public/img/types/${name}.svg`).toString("base64")}">`;

/** Waits for the typeface and pictures, then saves the page as a PNG. */
export async function render(page, html, path) {
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, type: "png" });
}
