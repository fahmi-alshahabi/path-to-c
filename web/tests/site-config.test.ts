import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SUPPORT_URL } from "../src/site-config";

const web = join(import.meta.dirname, "..");
const read = (...parts: string[]) => readFileSync(join(web, ...parts), "utf8");

describe("site config", () => {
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
    expect(read("src", "client", "plan", "App.tsx")).toMatch(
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
