/**
 * Regenerates the README screenshots from a running site (default: the local dev server).
 *
 *   node scripts/screenshots.mjs [base URL] [output dir]
 */
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://127.0.0.1:8787";
const out = process.argv[3] ?? "../docs/images";

const browser = await chromium.launch();

/** Opens a page at laptop size, kept out of the usage counts (ADR-013). */
async function open(path) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    extraHTTPHeaders: { "X-No-Count": "1" },
  });
  await page.route("**/api/visit", (route) => route.abort());
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  return page;
}
const save = (page, name) =>
  page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88 });

await save(await open("/"), "home");
const plan = await open("/plan/?example=terrace");
await plan.locator("#route-cheapest").waitFor();
await save(plan, "plan-overview");
await plan.evaluate(() => {
  const route = document.querySelector("#route-cheapest");
  if (route) window.scrollTo(0, route.getBoundingClientRect().top + window.scrollY - 40);
});
await save(plan, "plan-cheapest-route");
await browser.close();
console.log(`Saved home.jpg, plan-overview.jpg and plan-cheapest-route.jpg to ${out}`);
