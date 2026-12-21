/** The brand's parts for rendered images: colours, typeface, logo and drawings. */
import { readFileSync } from "node:fs";

export const INK = "#15191b";
export const TEXT = "#3a4347";
export const MUTED = "#5a6469";
export const LINE = "#e1e5e6";
export const SURFACE = "#f4f6f6";
export const ACCENT = "#0b7350";

const font = readFileSync("public/fonts/inter-v1.woff2").toString("base64");

export const BASE_CSS = `@font-face { font-family: "Inter"; font-weight: 100 900;
    src: url(data:font/woff2;base64,${font}) format("woff2"); }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Inter", sans-serif; font-optical-sizing: auto; letter-spacing: -0.012em; color: ${TEXT};
    background: ${SURFACE}; overflow: hidden; position: relative; }
  h1 { color: ${INK}; font-weight: 600; line-height: 1.05; letter-spacing: -0.032em; text-wrap: balance; }
  .street { overflow: visible; }
  .logo { display: flex; align-items: center; gap: 14px; color: ${INK}; font-weight: 600; letter-spacing: -0.025em; }`;

export const logo = (height) =>
  `<div class="logo"><svg height="${height}" viewBox="0 4 32 24"><path d="M4 4h15.6a3 3 0 0 1 2.2 1L31.3 15a1.5 1.5 0 0 1 0 2L21.8 27a3 3 0 0 1-2.2 1H4a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill="${ACCENT}"/><path d="M16.9 12a5.7 5.7 0 1 0 0 8" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>Path to C</div>`;

export const street = readFileSync("src/partials/street.html", "utf8");

export const drawing = (name) =>
  `<img alt="" src="data:image/svg+xml;base64,${readFileSync(`public/img/types/${name}.svg`).toString("base64")}">`;

/** Waits for the typeface and pictures, then saves the page as a PNG. */
export async function render(page, html, path) {
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, type: "png" });
}
