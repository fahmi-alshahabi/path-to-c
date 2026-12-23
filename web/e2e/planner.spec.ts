import { expect, test } from "@playwright/test";
import { mockApi, snapshotFixture, TERRACE_CERT } from "./helpers";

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
    await expect(page.getByRole("link", { name: "Check it on GOV.UK" })).toHaveAttribute(
      "href",
      `https://find-energy-certificate.service.gov.uk/energy-certificate/${TERRACE_CERT}`,
    );
  });

  test("brings the results into view on a phone", async ({ page }) => {
    await mockApi(page);
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");
    await page.getByLabel("Your rental's postcode").fill("bs0 0xx");
    await page.getByRole("button", { name: "Find my EPC" }).click();
    await expect(page.getByRole("link", { name: /12 Example Terrace/ })).toBeInViewport();
  });

  test("narrows a long list of addresses with a filter", async ({ page }) => {
    const results = Array.from({ length: 30 }, (_, i) => ({
      certificateNumber: `1000-2000-3000-4000-${5000 + i}`,
      address: `Flat ${i + 1}, Park House, Bristol`,
      band: "D",
      lodgedOn: "2024-03-14",
    }));
    await page.route("**/api/epc/search?**", (route) =>
      route.fulfill({ json: { postcode: "BS0 0XX", results } }),
    );
    await page.goto("/?postcode=BS0%200XX");
    const filter = page.getByLabel("Filter by number or street");
    const visible = page.locator("#search-results a.result:visible");
    await expect(visible).toHaveCount(30);

    await filter.fill("flat 12");
    await expect(visible).toHaveCount(1);
    await expect(visible).toContainText("Flat 12, Park House");
    await expect(page.getByText("Showing 1 of 30 addresses.")).toBeVisible();

    await filter.fill("flat 99");
    await expect(visible).toHaveCount(0);
    await expect(page.getByText("No addresses match")).toBeVisible();

    await filter.fill("");
    await expect(visible).toHaveCount(30);
  });

  test("marks expired certificates in the list", async ({ page }) => {
    await page.route("**/api/epc/search?**", (route) =>
      route.fulfill({
        json: {
          postcode: "BS0 0XX",
          results: [
            {
              certificateNumber: "1000-2000-3000-4000-5001",
              address: "1 Old Lane, Bristol",
              band: "E",
              lodgedOn: "2009-04-20",
            },
            {
              certificateNumber: "1000-2000-3000-4000-5002",
              address: "2 Old Lane, Bristol",
              band: "C",
              lodgedOn: "2024-03-14",
            },
          ],
        },
      }),
    );
    await page.goto("/?postcode=BS0%200XX");
    await expect(page.getByRole("link", { name: /1 Old Lane/ })).toContainText(
      "EPC lodged 20 Apr 2009 · expired",
    );
    await expect(page.getByRole("link", { name: /2 Old Lane/ })).not.toContainText("expired");
  });

  test("keeps short lists simple, with no filter", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?postcode=BS0%200XX");
    await expect(page.getByText("2 properties with an EPC at BS0 0XX")).toBeVisible();
    await expect(page.getByLabel("Filter by number or street")).toHaveCount(0);
  });

  test("rejects an invalid postcode accessibly", async ({ page }) => {
    await page.goto("/");
    const input = page.getByLabel("Your rental's postcode");
    await input.fill("12345");
    await page.getByRole("button", { name: "Find my EPC" }).click();
    await expect(page.getByRole("alert")).toHaveText(/full UK postcode/);
    await expect(input).toHaveAttribute("aria-invalid", "true");
  });

  test("searches from the header search on any other page", async ({ page, isMobile }) => {
    test.skip(isMobile, "Phones reach the search through the menu.");
    await mockApi(page);
    await page.goto("/rules/");
    await page.getByRole("search").getByLabel("Postcode").fill("bs0 0xx");
    await page.getByRole("search").getByRole("button", { name: "Search" }).click();
    await expect(page.getByText("2 properties with an EPC at BS0 0XX")).toBeVisible();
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
    const plan = page.locator("#route-cheapest");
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
    const glance = page.locator(".answer", { hasText: "Cheapest likely route to C" });
    await expect(glance).toContainText("£3,510–£5,120");
    await glance.getByRole("link", { name: "See the plan" }).click();
    await expect(page).toHaveURL(/#route-cheapest$/);
    await expect(page.locator("#route-cheapest")).toBeInViewport();
  });

  test("sums up a plan that goes over the cap", async ({ page }) => {
    const cert = "1111-2222-3333-4444-5555";
    await page.route(`**/api/epc/certificate/${cert}`, (route) =>
      route.fulfill({ json: snapshotFixture("live-shape-semi-d61.json", cert) }),
    );
    await page.goto(`/plan/?cert=${cert}&spent=8000`);
    const glance = page.locator(".answer", {
      hasText: "Reaching C likely costs more than your £2,000 cap",
    });
    await expect(glance).toContainText("You're not required to spend more than the cap");
    await glance.getByRole("link", { name: "See your options" }).click();
    await expect(page).toHaveURL(/#route-cheapest$/);
  });

  test("says plainly when C looks out of reach", async ({ page }) => {
    const cert = "2222-3333-4444-5555-6666";
    await page.route(`**/api/epc/certificate/${cert}`, (route) =>
      route.fulfill({ json: snapshotFixture("mhclg-rdsap-20.0.0-sample.json", cert) }),
    );
    await page.goto(`/plan/?cert=${cert}`);
    const glance = page.locator(".answer", {
      hasText: "Reaching C looks unlikely with the measures on this EPC",
    });
    await glance.getByRole("link", { name: "See your options" }).click();
    await expect(page).toHaveURL(/#route-cap$/);
    await expect(page.locator("#route-cap")).toBeInViewport();
    await expect(page.locator("#route-unreachable")).toBeVisible();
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

  test("asks whether the plan was useful, and thanks a Yes", async ({ page }) => {
    await page.goto("/plan/?example=terrace");
    const section = page.getByRole("region", { name: "Was this plan useful?" });
    await section.getByRole("button", { name: "Yes" }).click();
    // The buttons go, so focus must land on the reply, not be lost.
    await expect(section.getByText("Thank you, that's good to hear.")).toBeFocused();
    await expect(section.getByRole("button")).toHaveCount(0);
  });

  test("offers a way to say what was wrong after a No, and drops the tip", async ({ page }) => {
    await page.goto("/plan/?example=terrace");
    const section = page.getByRole("region", { name: "Was this plan useful?" });
    await section.getByRole("button", { name: "No", exact: true }).click();
    await expect(section.getByRole("link", { name: "tell us on GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/fahmi-alshahabi/path-to-c/issues/new",
    );
    await expect(section.getByRole("link", { name: /Ko-fi/ })).toHaveCount(0);
  });

  test("shows the updated plan beside the measures as they're ticked", async ({ page }) => {
    await page.goto("/plan/?example=terrace");
    const result = page.locator(".settings__result");
    await expect(result).toContainText("£3,510–£5,120");
    await page.locator("#m-6").getByLabel("Rule this out").check();
    await expect(result).not.toContainText("£3,510–£5,120");
    await expect(result).toContainText(/£[\d,]+–£[\d,]+/);
  });

  test("hides interactive controls when printed", async ({ page }) => {
    await page.goto("/plan/?example=terrace");
    await expect(page.locator(".measure-card__controls").first()).toBeVisible();
    await page.emulateMedia({ media: "print" });
    // The sliding pointer must print where the plan ends up, on band C's row.
    const plan = page.locator(".ladder__plan").first();
    expect(await plan.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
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
      "/guides/gas-boiler/",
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

  test("shows whole key tables on a phone, without sideways scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    const tables = [
      ["/insights/", "Backtest results"],
      ["/insights/", "Measures in the cheapest plans"],
    ] as const;
    for (const [path, name] of tables) {
      await page.goto(path);
      await page.addStyleTag({
        content:
          "body,input,select,button{font-family:Verdana,'DejaVu Sans',sans-serif !important}",
      });
      const table = page.getByRole("region", { name });
      const overflow = await table.evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(overflow, `${name} on ${path} scrolls by ${overflow}px`).toBeLessThanOrEqual(0);
    }
  });
});
