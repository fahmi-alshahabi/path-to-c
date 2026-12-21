/**
 * Renders the logo as a square profile picture (512 × 512), for forum and social accounts.
 * Sites crop these to a circle, so the mark keeps well inside one.
 *
 *   node scripts/avatar.mjs            (from web/, writes ../docs/launch/avatar.png)
 */
import { chromium } from "@playwright/test";
import { ACCENT, render } from "./brand.mjs";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
await render(
  page,
  `<!doctype html><html><body style="margin:0;width:512px;height:512px;background:${ACCENT};display:grid;place-items:center">
    <svg width="300" viewBox="0 4 32 24"><path d="M4 4h15.6a3 3 0 0 1 2.2 1L31.3 15a1.5 1.5 0 0 1 0 2L21.8 27a3 3 0 0 1-2.2 1H4a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill="#ffffff"/><path d="M16.9 12a5.7 5.7 0 1 0 0 8" fill="none" stroke="${ACCENT}" stroke-width="3.4" stroke-linecap="round"/></svg>
  </body></html>`,
  "../docs/launch/avatar.png",
);
await browser.close();
console.log("Wrote ../docs/launch/avatar.png");
