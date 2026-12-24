import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/plan/?example=terrace",
  "/rules/",
  "/insights/",
  "/insights/areas/",
  "/insights/areas/#BS",
  "/guides/",
  "/guides/terraced-house/",
  "/guides/flat/",
  "/guides/gas-boiler/",
  "/methodology/",
  "/about/",
  "/privacy/",
  "/terms/",
  "/data-licence/",
];

/** Off by default in axe, but Lighthouse reports it: every table cell needs a row or column heading. */
const TABLE_HEADINGS = { rules: { "td-has-header": { enabled: true } } };

for (const path of PAGES) {
  test(`no WCAG 2.1 AA violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page })
      .options(TABLE_HEADINGS)
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const summary = results.violations.map(
      (v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s) – ${v.help}`,
    );
    expect(summary, summary.join("\n")).toEqual([]);
  });
}

test("no WCAG 2.1 AA violations in a long list of search results with its filter", async ({
  page,
}) => {
  const results = Array.from({ length: 20 }, (_, i) => ({
    certificateNumber: `1000-2000-3000-4000-${5000 + i}`,
    address: `Flat ${i + 1}, Park House, Bristol`,
    band: i % 2 ? "D" : "E",
    lodgedOn: "2024-03-14",
  }));
  await page.route("**/api/epc/search?**", (route) =>
    route.fulfill({ json: { postcode: "BS0 0XX", results } }),
  );
  await page.goto("/?postcode=BS0%200XX");
  await page.getByLabel("Filter by number or street").fill("flat 1");
  await expect(page.getByText(/Showing \d+ of 20 addresses/)).toBeVisible();
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = axe.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s) – ${v.help}`,
  );
  expect(summary, summary.join("\n")).toEqual([]);
});

test("the phone menu opens, works by keyboard and has no WCAG 2.1 AA violations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const rules = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "The 2030 rules" });
  await expect(rules).toBeHidden();
  await page.getByRole("button", { name: "Menu" }).press("Enter");
  await expect(rules).toBeVisible();
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(rules).toBeHidden();
});

test("keyboard users can skip to the main content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});
