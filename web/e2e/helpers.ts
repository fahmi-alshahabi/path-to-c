import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { normaliseCertificate } from "../src/core/epc";

const fixtures = join(import.meta.dirname, "..", "tests", "fixtures");

export function snapshotFixture(name: string, certificateNumber: string) {
  const raw = JSON.parse(readFileSync(join(fixtures, name), "utf8"));
  return normaliseCertificate(raw, certificateNumber);
}

export const TERRACE_CERT = "0000-1111-2222-3333-4444";

/** Mocks the API so the browser sees a postcode with two properties and one certificate. */
export async function mockApi(page: Page): Promise<void> {
  await page.route("**/api/epc/search?**", async (route) => {
    const url = new URL(route.request().url());
    const postcode = url.searchParams.get("postcode");
    await route.fulfill({
      json: {
        postcode,
        results: [
          {
            certificateNumber: TERRACE_CERT,
            address: "12 Example Terrace, Bristol",
            band: "D",
            lodgedOn: "2024-03-14",
          },
          {
            certificateNumber: "5555-6666-7777-8888-9999",
            address: "14 Example Terrace, Bristol",
            band: "C",
            lodgedOn: "2022-01-02",
          },
        ],
      },
    });
  });
  await page.route(`**/api/epc/certificate/${TERRACE_CERT}`, async (route) => {
    await route.fulfill({ json: snapshotFixture("terrace-d58.json", TERRACE_CERT) });
  });
}
