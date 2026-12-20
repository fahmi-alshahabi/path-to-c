import { describe, expect, it } from "vitest";
import { addSocialMeta, pagePath, previewImage } from "../scripts/social-meta";

const SITE = "https://example.test";
const all = () => true;
const page = (head: string) => `<html><head>${head}</head><body></body></html>`;

describe("link-preview tags", () => {
  it("maps page files to paths", () => {
    expect(pagePath("/index.html")).toBe("/");
    expect(pagePath("/guides/flat/index.html")).toBe("/guides/flat/");
    expect(pagePath("/404.html")).toBe("/404.html");
  });

  it("picks a page's own preview image, falling back to the home image", () => {
    expect(previewImage("/guides/flat/", all)).toBe("guide-flat");
    expect(previewImage("/guides/", all)).toBe("guides");
    expect(previewImage("/insights/", all)).toBe("insights");
    expect(previewImage("/plan/", all)).toBe("home");
    expect(previewImage("/guides/castle/", (name) => name !== "guide-castle")).toBe("home");
  });

  it("adds image, URL and card tags, and fills a missing title and description", () => {
    const html = addSocialMeta(
      page(
        '<title>The 2030 rules | Path to C</title><meta name="description" content="Plain English." />',
      ),
      "/rules/",
      SITE,
      all,
    );
    expect(html).toContain(
      '<meta property="og:image" content="https://example.test/og/rules.png" />',
    );
    expect(html).toContain('<meta property="og:url" content="https://example.test/rules/" />');
    expect(html).toContain('<meta property="og:title" content="The 2030 rules" />');
    expect(html).toContain('<meta property="og:description" content="Plain English." />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html.indexOf("og:image")).toBeLessThan(html.indexOf("</head>"));
  });

  it("keeps a page's own title tags and never touches the 404 page", () => {
    const own = addSocialMeta(
      page('<title>X | Path to C</title><meta property="og:title" content="Own" />'),
      "/",
      SITE,
      all,
    );
    expect(own.match(/og:title/g)).toHaveLength(1);
    const notFound = page("<title>Not found</title>");
    expect(addSocialMeta(notFound, "/404.html", SITE, all)).toBe(notFound);
  });
});
