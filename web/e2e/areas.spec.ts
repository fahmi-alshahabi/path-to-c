import { expect, type Page, test } from "@playwright/test";

const PAGE = "/insights/areas/";

const card = (page: Page) => page.locator("#area-card");
const search = async (page: Page, query: string) => {
  await page.getByLabel("Postcode, town or county").fill(query);
  await page.getByRole("button", { name: "Show" }).click();
};
/** The card must always say the same as the area's row in the table. */
const expectCardToMatchRow = async (page: Page, code: string) => {
  const cells = await page.locator(`#area-${code} td`).allTextContents();
  const [below = "", within = "", unlikely = "", , homes = ""] = cells;
  await expect(page.locator("#area-below")).toHaveText(below);
  await expect(page.locator('[data-part="1"]')).toHaveText(within);
  await expect(page.locator('[data-part="2"]')).toHaveText(unlikely);
  await expect(page.locator("#area-basis")).toContainText(`Based on ${homes} homes`);
};

test.describe("local figures", () => {
  test("shows the area for a postcode without sending it anywhere", async ({ page }) => {
    const sent: string[] = [];
    page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));
    await page.goto(PAGE);
    await expect(card(page).getByRole("heading")).toHaveText("England and Wales");

    await search(page, "bs6 5bh");
    await expect(card(page).getByRole("heading", { name: "Bristol" })).toBeFocused();
    await expect(card(page)).toContainText("Includes Weston-super-Mare");
    await expectCardToMatchRow(page, "BS");
    await expect(page.locator("#area-below")).toBeInViewport();
    await expect(page).toHaveURL(/\/insights\/areas\/#BS$/);
    expect(sent.filter((request) => /bs6|5bh/i.test(request))).toEqual([]);
  });

  test("asks which one when a town's name belongs to several areas", async ({ page }) => {
    await page.goto(PAGE);
    await search(page, "Newport");
    await expect(page.getByRole("status")).toContainText("More than one area matches “Newport”");
    await page.getByRole("button", { name: "Telford (TF)" }).click();
    await expect(card(page).getByRole("heading", { name: "Telford" })).toBeFocused();
    await expectCardToMatchRow(page, "TF");
    await expect(page.getByRole("status")).toBeEmpty();
  });

  test("says why when there's nothing to show, and keeps the last figure", async ({ page }) => {
    await page.goto(`${PAGE}#CA`);
    const status = page.getByRole("status");
    const box = page.getByLabel("Postcode, town or county");
    await search(page, "EH1 1AA");
    await expect(status).toHaveText("These figures only cover England and Wales.");
    await search(page, "xyzzy");
    await expect(status).toContainText("We couldn't find that.");
    await expect(box).toHaveAttribute("aria-invalid", "true");
    await search(page, "Kent");
    await expect(status.getByRole("button")).toHaveText([
      "Canterbury (CT)",
      "Dartford (DA)",
      "Medway (ME)",
      "Tonbridge (TN)",
    ]);
    await expect(box).toHaveAttribute("aria-invalid", "false");
    await search(page, "");
    await expect(status).toHaveText("Type a postcode, town or county first.");
    await expect(card(page).getByRole("heading")).toHaveText("Carlisle");
  });

  test("opens on the area in the address", async ({ page }) => {
    await page.goto(`${PAGE}#ll`);
    await expect(card(page).getByRole("heading")).toHaveText("Llandudno");
    await expectCardToMatchRow(page, "LL");
    await expect(card(page).getByRole("link", { name: "Check your own rental" })).toBeInViewport();
    await page.evaluate(() => {
      window.location.hash = "#SL";
    });
    await expect(card(page).getByRole("heading")).toHaveText("Slough");
    await expectCardToMatchRow(page, "SL");
  });

  test("picks an area from the map", async ({ page, isMobile }) => {
    await page.goto(PAGE);
    const tile = page.locator('[data-tile="NE"]');
    const label = page.locator("#map-tip");
    if (isMobile) {
      // A tap labels the tile and leaves the map where it is. The label leads to the card.
      await page
        .locator("#area-map")
        .evaluate((map) => map.scrollIntoView({ behavior: "instant" }));
      const before = await tile.boundingBox();
      await tile.tap();
      await expect(label).toContainText("Newcastle upon Tyne (NE)");
      const after = await tile.boundingBox();
      expect(Math.abs((after?.y ?? 0) - (before?.y ?? 99))).toBeLessThan(2);
      await label.tap();
      await expect(label).toBeHidden();
    } else {
      await tile.hover();
      await expect(label).toContainText("Newcastle upon Tyne (NE)");
      await tile.click();
      await page.mouse.move(0, 0);
      await expect(label).toBeHidden();
    }
    await expect(page.locator("#area-below")).toBeInViewport();
    await expect(card(page).getByRole("heading")).toHaveText("Newcastle upon Tyne");
    await expectCardToMatchRow(page, "NE");
  });

  test("gives no figure where there are too few homes", async ({ page }) => {
    await page.goto(`${PAGE}#LD`);
    await expect(card(page).getByRole("heading")).toHaveText("Llandrindod Wells");
    await expect(card(page)).toContainText("too few for a fair figure");
    await expect(page.locator("#area-below")).toBeHidden();
    await search(page, "Leeds");
    await expectCardToMatchRow(page, "LS");
    await expect(page.locator("#area-below")).toBeVisible();
  });

  test("fits every screen without scrolling sideways", async ({ page }) => {
    await page.goto(`${PAGE}#NE`);
    for (const width of [320, 375, 430, 640, 800, 1024]) {
      await page.setViewportSize({ width, height: 700 });
      const overflow = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll(".table-wrap")].map(
          (el) => el.scrollWidth - el.clientWidth,
        ),
      );
      expect(overflow, `${width}px wide`).toEqual([0, 0, 0, 0]);
    }
  });

  test("offers the figures as a spreadsheet", async ({ page }) => {
    await page.goto(PAGE);
    const link = page.getByRole("link", { name: "Download the figures (CSV)" });
    const response = await page.request.get((await link.getAttribute("href")) ?? "");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/csv");
    expect(await response.text()).toMatch(/^postcode_area,name,includes,/);
  });
});

test.describe("local figures without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("the map leads to the table", async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator("#area-form")).toBeHidden();
    await expect(card(page)).toContainText("of private rentals are below C");
    await page.locator('[data-tile="BS"]').click();
    await expect(page).toHaveURL(/#area-BS$/);
    await expect(page.locator("#area-BS")).toBeInViewport();
    await expect(page.locator("#area-BS")).toContainText("Bristol");
  });
});
