import { expect, test } from "@playwright/test";
import { SUPPORT_URL } from "../src/site-config";

// Support links exist only once the owner has set SUPPORT_URL in src/site-config.ts.
test.describe("support links", () => {
  test("appear only when configured, and point at the configured page", async ({ page }) => {
    await page.goto("/plan/?example=terrace");
    await expect(page.getByRole("heading", { name: /cheapest likely route/i })).toBeVisible();
    const koFi = page.locator('a[href*="ko-fi.com"]');
    if (!SUPPORT_URL) {
      await expect(koFi).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Was this plan useful?" })).toHaveCount(0);
      return;
    }
    await expect(koFi).toHaveCount(2); // the plan's box and the footer
    for (const link of await koFi.all()) {
      await expect(link).toHaveAttribute("href", SUPPORT_URL);
      await expect(link).toHaveAttribute("rel", /noreferrer/);
    }
    await expect(
      page.getByRole("link", { name: "Support Path to C on Ko-fi (opens in a new tab)" }),
    ).toHaveAttribute("target", "_blank");
  });

  test("explain tips on the privacy and terms pages when configured", async ({ page }) => {
    for (const path of ["/privacy/", "/terms/"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: "Tips" })).toHaveCount(SUPPORT_URL ? 1 : 0);
    }
  });

  test("mention the optional tip on the about page when configured", async ({ page }) => {
    await page.goto("/about/");
    const tip = page.locator("main").getByRole("link", { name: "Ko-fi" });
    await expect(tip).toHaveCount(SUPPORT_URL ? 1 : 0);
    if (SUPPORT_URL) await expect(tip).toHaveAttribute("rel", /noreferrer/);
  });
});
