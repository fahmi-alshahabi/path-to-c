import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { addCharts, bar, calibrationChart, loadStudy, share } from "../scripts/charts";
import { addContents, addFontPreload, FONT_PATH } from "../scripts/page-shell";

const web = join(import.meta.dirname, "..");
const study = loadStudy(join(web, "..", "data", "study"));

describe("contents list", () => {
  const page = (body: string) => `<article>${body}</article><!-- contents --><footer></footer>`;

  it("links to every heading, giving ids to those without one", () => {
    const html = addContents(
      page('<h2>The cost cap</h2><h2 id="own">Kept as it is</h2><h2>What\'s <em>next</em>?</h2>'),
    );
    expect(html).toContain('<h2 id="the-cost-cap">The cost cap</h2>');
    expect(html).toContain('<h2 id="own">Kept as it is</h2>');
    expect(html).toContain('<nav class="toc" aria-label="On this page">');
    expect(html).toContain('<a href="#own">Kept as it is</a>');
    expect(html).toContain('<a href="#whats-next">What\'s next?</a>');
    expect(html).not.toContain("<!-- contents -->");
  });

  it("leaves short pages, and pages that don't ask for one, alone", () => {
    expect(addContents(page("<h2>One</h2><h2>Two</h2>"))).not.toContain("<nav");
    expect(addContents("<h2>One</h2>")).toBe("<h2>One</h2>");
  });
});

describe("typeface", () => {
  it("is preloaded once, from this site, with its licence beside it", () => {
    const once = addFontPreload("<title>A page</title>");
    expect(once).toContain(`href="${FONT_PATH}" as="font"`);
    expect(addFontPreload(once)).toBe(once);
    expect(existsSync(join(web, "public", FONT_PATH))).toBe(true);
    expect(readFileSync(join(web, "public", "fonts", "OFL.txt"), "utf8")).toContain(
      "SIL Open Font License",
    );
    expect(readFileSync(join(web, "src/client/styles/main.css"), "utf8")).toContain(FONT_PATH);
  });
});

describe("charts", () => {
  it("draws bars and shares in proportion", () => {
    expect(bar(43)).toContain('<rect width="43" height="10"');
    expect(bar(140)).toContain('<rect width="100" height="10" fill="#9ad750"/>');
    const widths = [...share([50, 30, 20]).matchAll(/ width="([\d.]+)" height/g)].map((m) =>
      Number(m[1]),
    );
    expect(widths).toEqual([49.5, 29.5, 20]);
  });

  it("plots every calibration group and describes them for screen readers", () => {
    const svg = calibrationChart(study.calibration);
    for (const b of study.calibration) expect(svg).toContain(`${b.n} homes`);
    expect(svg).toMatch(/aria-label="Predicted chance of C[^"]+100% reached C\."/);
  });

  it("fails the build on a chart it doesn't know, and uses no inline styles", () => {
    expect(() => addCharts("<!-- chart:nope -->", study)).toThrow(/Unknown chart/);
    const html = addCharts(
      "<!-- bar:5 --><!-- key:1 --><!-- share:1,1 --><!-- chart:calibration -->",
      study,
    );
    expect(html).not.toContain("<!--");
    expect(html).not.toContain("style=");
  });
});
