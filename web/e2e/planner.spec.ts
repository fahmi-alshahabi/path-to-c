import { expect, test } from "@playwright/test";
import { mockApi, TERRACE_CERT } from "./helpers";

test.describe("postcode search", () => {
  test("finds a property and opens its plan", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await page.getByLabel("Your rental's postcode").fill("bs0 0xx");
    await page.getByRole("button", { name: "Find my EPC" }).click();

    await expect(page.getByText("2 properties with an EPC at BS0 0XX")).toBeVisible();
    await expect(page).toHaveURL(/postcode=BS0\+0XX/);
    await page.getByRole("link", { name: /12 Example Terrace/ }).click();

    await expect(page).toHaveURL(new RegExp(`/plan/\\?cert=${TERRACE_CERT}`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("12 Example Terrace, Bristol");
    await expect(page.getByText("Your cheapest likely route to C")).toBeVisible();
    await expect(page.getByText(/\d+% chance of C/).first()).toBeVisible();
  });

  test("brings the results into view on a phone", async ({ page }) => {
    await mockApi(page);
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");
    await page.getByLabel("Your rental's postcode").fill("bs0 0xx");
    await page.getByRole("button", { name: "Find my EPC" }).click();
    await expect(page.getByRole("link", { name: /12 Example Terrace/ })).toBeInViewport();
  });

  test("rejects an invalid postcode accessibly", async ({ page }) => {
    await page.goto("/");
    const input = page.getByLabel("Your rental's postcode");
    await input.fill("12345");
    await page.getByRole("button", { name: "Find my EPC" }).click();
    await expect(page.getByRole("alert")).toHaveText(/full UK postcode/);
    await expect(input).toHaveAttribute("aria-invalid", "true");
  });

  test("explains when live lookup is unavailable", async ({ page }) => {
    await page.route("**/api/epc/search?**", (route) =>
      route.fulfill({ status: 503, json: { error: { code: "not_configured", message: "x" } } }),
    );
    await page.goto("/?postcode=BS1%204DJ");
    await expect(page.getByText("Live EPC lookup isn't switched on yet.")).toBeVisible();
    await expect(page.getByRole("link", { name: "See an example plan instead" })).toBeVisible();
  });
});

test.describe("planner", () => {
  test("re-plans when a measure is marked done, and keeps state in the URL", async ({ page }) => {
    await page.goto("/plan/?example=terrace");
    const plan = page.locator(".card--brand").first();
    await expect(plan).toContainText("£3,510–£5,120");

    await page.locator("#m-1").getByLabel("Already done since this EPC").check();
    await expect(page).toHaveURL(/done=1/);
    await expect(plan).toContainText("Already done: Loft insulation");
    await expect(plan).not.toContainText("£3,510–£5,120");

    await page.reload();
    await expect(page.locator("#m-1").getByLabel("Already done since this EPC")).toBeChecked();
  });

  test("puts the answer at the top and links down to the plan", async ({ page }) => {
    await page.goto("/plan/?example=terrace");
    const glance = page.locator(".notice", { hasText: "Cheapest likely route to C:" });
    await expect(glance).toContainText("£3,510–£5,120");
    await glance.getByRole("link", { name: "See the plan" }).click();
    await expect(page).toHaveURL(/#route-cheapest$/);
    await expect(page.locator("#route-cheapest")).toBeInViewport();
  });

  test("uses the landlord's own quote", async ({ page }) => {
    await page.goto("/plan/?example=terrace");
    const quote = page.getByLabel("Your quote for Draught proofing, in pounds");
    await quote.fill("300");
    await quote.blur();
    await expect(page).toHaveURL(/q=4%3A300/);
    await expect(page.locator("#m-4")).toContainText("Your quote");
  });

  test("shows a clear error for an unknown certificate", async ({ page }) => {
    await page.route("**/api/epc/certificate/**", (route) =>
      route.fulfill({
        status: 404,
        json: { error: { code: "not_found", message: "Nothing found on the EPC register" } },
      }),
    );
    await page.goto("/plan/?cert=9999-9999-9999-9999-9999");
    await expect(
      page.getByRole("heading", { name: "We couldn't load this certificate" }),
    ).toBeVisible();
    await expect(page.getByRole("alert")).toContainText("Nothing found");
  });

  test("hides interactive controls when printed", async ({ page }) => {
    await page.goto("/plan/?example=terrace");
    await expect(page.locator(".measure-card__controls").first()).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".measure-card__controls").first()).toBeHidden();
    await expect(page.getByText("Your cheapest likely route to C")).toBeVisible();
  });

  test("fits small screens without sideways scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const paths = [
      "/",
      "/plan/?example=terrace",
      "/rules/",
      "/insights/",
      "/guides/",
      "/guides/detached-house/",
      "/methodology/",
      "/about/",
    ];
    for (const path of paths) {
      await page.goto(path);
      // Stress with a deliberately wide font so the result doesn't depend on the OS's fonts
      // (CI on Linux caught a 33px overflow that Windows fonts hid).
      await page.addStyleTag({
        content:
          "body,input,select,button{font-family:Verdana,'DejaVu Sans',sans-serif !important}",
      });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
    }
  });

  test("shows the whole backtest table on a phone, without sideways scrolling", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto("/insights/");
    await page.addStyleTag({
      content: "body,input,select,button{font-family:Verdana,'DejaVu Sans',sans-serif !important}",
    });
    const table = page.getByRole("region", { name: "Backtest results" });
    const overflow = await table.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow, `the backtest table scrolls by ${overflow}px`).toBeLessThanOrEqual(0);
  });
});
