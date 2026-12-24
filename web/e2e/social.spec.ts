import { expect, test } from "@playwright/test";

// What LinkedIn, Reddit and messaging apps read when someone shares a link.
const PAGES: Array<[string, string]> = [
  ["/", "home"],
  ["/plan/?example=terrace", "home"],
  ["/rules/", "rules"],
  ["/insights/", "insights"],
  ["/insights/areas/", "areas"],
  ["/guides/", "guides"],
  ["/guides/terraced-house/", "guide-terraced-house"],
  ["/guides/gas-boiler/", "guide-gas-boiler"],
];

for (const [path, image] of PAGES) {
  test(`link preview for ${path}`, async ({ page, request }) => {
    await page.goto(path);
    const og = (property: string) =>
      page.locator(`meta[property="${property}"]`).first().getAttribute("content");
    const imageUrl = await og("og:image");
    expect(imageUrl).toMatch(new RegExp(`^https://[^/]+/og/${image}\\.png$`));
    expect(await og("og:title")).toBeTruthy();
    expect(await og("og:url")).toMatch(/^https:\/\//);
    expect(await page.locator('meta[name="twitter:card"]').getAttribute("content")).toBe(
      "summary_large_image",
    );
    // The image itself is served by this site.
    const res = await request.get(new URL(imageUrl ?? "").pathname);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/png");
  });
}
