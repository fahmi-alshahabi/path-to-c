import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isNoindex, sitemapXml } from "../scripts/sitemap";

const webRoot = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(webRoot, file), "utf8");

describe("sitemap", () => {
  it("recognises a noindex robots tag", () => {
    expect(isNoindex('<meta name="robots" content="noindex" />')).toBe(true);
    expect(isNoindex("<meta name='robots' content='noindex, follow'>")).toBe(true);
    expect(isNoindex('<meta name="robots" content="index, follow" />')).toBe(false);
    expect(isNoindex('<meta name="description" content="noindex is a word" />')).toBe(false);
  });

  it("lists indexable pages and leaves out the plan page and the 404", () => {
    const xml = sitemapXml(
      ["index.html", "plan/index.html", "rules/index.html", "about/index.html", "404.html"],
      read,
      "https://example.test",
    );
    expect(xml).toContain("<loc>https://example.test/</loc>");
    expect(xml).toContain("<loc>https://example.test/rules/</loc>");
    expect(xml).toContain("<loc>https://example.test/about/</loc>");
    expect(xml).not.toContain("/plan/");
    expect(xml).not.toContain("404");
  });

  it("keeps the plan page out of search on purpose", () => {
    // Plans are per certificate, so indexing them would mean endless near-duplicate URLs.
    expect(isNoindex(read("plan/index.html"))).toBe(true);
    expect(isNoindex(read("index.html"))).toBe(false);
  });
});
