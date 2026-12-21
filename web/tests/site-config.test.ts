import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SHARE_URL, SITE_URL, SUPPORT_URL } from "../src/site-config";

const web = join(import.meta.dirname, "..");
const read = (...parts: string[]) => readFileSync(join(web, ...parts), "utf8");

describe("site config", () => {
  it("keeps the share-page script's addresses in step with the site config", () => {
    const script = read("scripts", "share-pages.mjs");
    expect(script).toContain(`const SITE = "${SITE_URL}";`);
    expect(script).toContain(`const SHARE = "${SHARE_URL}";`);
  });

  it("explains the usage counts wherever pages send them", () => {
    expect(read("src", "client", "site.ts")).toContain("countVisit()");
    const privacy = read("privacy", "index.html");
    expect(privacy).toContain("<h2>Usage counts</h2>");
    expect(privacy).toMatch(/Global Privacy Control/);
    expect(read("about", "index.html")).toMatch(/daily totals/);
  });

  it("has no support link, or a plain Ko-fi page address", () => {
    // Rejects http://, other sites and pasted tracking parameters. It can't catch a
    // misspelt page name, so open the live link after every change.
    if (SUPPORT_URL !== null)
      expect(SUPPORT_URL).toMatch(/^https:\/\/ko-fi\.com\/[A-Za-z0-9_]{3,}$/);
  });

  it("only ever links to the support page without leaking where the visitor came from", () => {
    for (const name of ["support-footer.html"]) {
      expect(read("src", "partials", name)).toMatch(/rel="noopener noreferrer"/);
    }
    expect(read("src", "client", "plan", "Feedback.tsx")).toMatch(
      /href=\{SUPPORT_URL\}\s+rel="noopener noreferrer"/,
    );
  });

  it("explains tips on the privacy and terms pages wherever the footer links to them", () => {
    expect(read("src", "partials", "footer.html")).toContain("<!-- support:footer -->");
    expect(read("privacy", "index.html")).toContain("<!-- support:privacy -->");
    expect(read("terms", "index.html")).toContain("<!-- support:terms -->");
    expect(read("src", "partials", "support-privacy.html")).toMatch(/Ko-fi/);
    expect(read("src", "partials", "support-terms.html")).toMatch(/voluntary/);
  });
});
