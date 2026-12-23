import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  addCharts,
  bar,
  calibrationChart,
  dots,
  key,
  ladderChart,
  loadStudy,
  share,
} from "../scripts/charts";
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
    expect(bar(140)).toContain('<rect width="100" height="10" fill="#0b7350"/>');
    const widths = [...share([50, 30, 20]).matchAll(/ width="([\d.]+)" height/g)].map((m) =>
      Number(m[1]),
    );
    expect(widths).toEqual([49.5, 29.5, 20]);
  });

  it("gives each part of a split bar the same colour as its key", () => {
    for (const parts of [
      [53, 30, 17],
      [67, 19, 10, 3],
    ]) {
      const colours = [...share(parts).matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]);
      expect(new Set(colours).size).toBe(parts.length);
      colours.forEach((colour, i) => {
        expect(key(i, parts.length)).toContain(`fill="${colour}"`);
      });
    }
    expect(() => share([50, 50])).toThrow("No colour for part 1 of 2");
  });

  it("gives every part on a page its key", () => {
    for (const page of ["insights/index.html", "guides/gas-boiler/index.html"]) {
      const html = readFileSync(join(web, page), "utf8");
      const parts = /<!-- share:([\d,]+) -->/.exec(html)?.[1]?.split(",") ?? [];
      expect(parts.length, page).toBeGreaterThan(2);
      const keys = [...html.matchAll(/<!-- key:(\d,\d) -->/g)].map((m) => m[1]);
      expect(keys, page).toEqual(parts.map((_, i) => `${i},${parts.length}`));
    }
  });

  it("plots every calibration group and describes them for screen readers", () => {
    const svg = calibrationChart(study.calibration);
    for (const b of study.calibration) expect(svg).toContain(`${b.n} homes`);
    expect(svg).toMatch(/aria-label="Predicted chance of C[^"]+100% reached C\."/);
  });

  it("draws one dot per combination, with one picked out", () => {
    const svg = dots(127);
    expect(svg.match(/<circle/g)).toHaveLength(127);
    expect(svg.match(/r="9"/g)).toHaveLength(1);
  });

  it("puts each pointer on its band's row of the ladder", () => {
    const svg = ladderChart(58, 72);
    expect(svg).toContain('aria-label="Energy rating now 58 (band D); plan estimate 72 (band C)"');
    const row = (text: string) =>
      Number(new RegExp(` y="(\\d+)"[^>]*>${text}</text>`).exec(svg)?.[1]);
    expect(Math.abs(row("58") - row("D"))).toBeLessThan(5);
    expect(Math.abs(row("72") - row("C"))).toBeLessThan(5);
    expect(row("72")).toBeLessThan(row("58"));
  });

  it("fails the build on a chart it doesn't know, and uses no inline styles", () => {
    expect(() => addCharts("<!-- chart:nope -->", study)).toThrow(/Unknown chart/);
    const html = addCharts(
      "<!-- bar:5 --><!-- key:1,3 --><!-- share:1,1,1 --><!-- ring:85 --><!-- cap:1,2 --><!-- dots:9 --><!-- ladder:58,72 --><!-- chart:calibration -->",
      study,
    );
    expect(html).not.toContain("<!--");
    expect(html).not.toContain("style=");
  });
});
