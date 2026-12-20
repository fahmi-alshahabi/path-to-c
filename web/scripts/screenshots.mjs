/**
 * Regenerates the README screenshots from a running site (default: the local dev server).
 *
 *   node scripts/screenshots.mjs [base URL] [output dir]
 */
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://127.0.0.1:8787";
const out = process.argv[3] ?? "../docs/images";

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1024, height: 768 },
  deviceScaleFactor: 1,
});
await page.goto(`${base}/plan/?example=terrace`);
const route = page.locator(".card--brand").first();
await route.waitFor();
await page.screenshot({ path: `${out}/plan-overview.jpg`, type: "jpeg", quality: 85 });

await page.evaluate(() => {
  const card = document.querySelector(".card--brand");
  if (card) window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 28);
});
await page.screenshot({ path: `${out}/plan-cheapest-route.jpg`, type: "jpeg", quality: 85 });
await browser.close();
console.log(`Saved plan-overview.jpg and plan-cheapest-route.jpg to ${out}`);
