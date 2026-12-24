import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import example from "../src/client/plan/example-terrace.json";
import { normaliseCertificate } from "../src/core/epc";
import { EVIDENCE } from "../src/core/evidence";
import { formatGbp, formatRange } from "../src/core/money";
import { buildPlan } from "../src/core/plan";
import { formatLongDate, RULES } from "../src/core/rules";

const webRoot = join(import.meta.dirname, "..");
const SKIP = new Set(["node_modules", "dist", "coverage", "tests", "e2e", ".wrangler", "public"]);

function htmlPages(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...htmlPages(full));
    else if (name.endsWith(".html") && !full.includes(`${join("src", "partials")}`)) out.push(full);
  }
  return out;
}

const pages = htmlPages(webRoot);

describe("static pages", () => {
  it("finds every page", () => {
    expect(pages.map((p) => relative(webRoot, p).replaceAll("\\", "/")).sort()).toEqual([
      "404.html",
      "about/index.html",
      "data-licence/index.html",
      "guides/bungalow/index.html",
      "guides/detached-house/index.html",
      "guides/flat/index.html",
      "guides/gas-boiler/index.html",
      "guides/index.html",
      "guides/maisonette/index.html",
      "guides/semi-detached-house/index.html",
      "guides/terraced-house/index.html",
      "index.html",
      "insights/areas/index.html",
      "insights/index.html",
      "methodology/index.html",
      "plan/index.html",
      "privacy/index.html",
      "rules/index.html",
      "terms/index.html",
    ]);
  });

  it("quotes the latest backtest figures wherever they appear", () => {
    const inSequence = EVIDENCE.backtest?.inSequence;
    expect(inSequence).toBeDefined();
    if (!inSequence) return;
    const pages = [
      "index.html",
      "about/index.html",
      "insights/index.html",
      "methodology/index.html",
    ];
    for (const page of pages) {
      const html = readFileSync(join(webRoot, page), "utf8");
      expect(html, page).toContain(String(inSequence.n));
      expect(html, page).toContain(`${Math.round(inSequence.within90 * 100)}%`);
      expect(html, page).toContain(`${inSequence.medianAbsError} point`);
    }
  });

  it("keeps the rules page's check date in step with the planner's", () => {
    const rules = readFileSync(join(webRoot, "rules/index.html"), "utf8");
    expect(rules).toContain(`Last checked ${formatLongDate(RULES.lastChecked)}`);
  });

  it("quotes the study's share of gas-heated rentals already at C", () => {
    const summary = JSON.parse(
      readFileSync(join(webRoot, "../data/study/study-summary.json"), "utf8"),
    );
    const share = Math.round(summary.gas_boiler_rentals.share_c_or_above * 100);
    for (const page of ["index.html", "rules/index.html"]) {
      const text = readFileSync(join(webRoot, page), "utf8").replace(/\s+/g, " ");
      expect(text, page).toContain(`${share}% of private rentals with a mains gas boiler`);
    }
  });

  it("shows the planner's real result in the home page's sample plan", () => {
    const home = readFileSync(join(webRoot, "index.html"), "utf8");
    const sample = home.slice(home.indexOf('class="window"'), home.indexOf('class="stage__link"'));
    const plan = buildPlan(normaliseCertificate(example), { today: "2026-12-21" });
    const cheapest = plan.cheapest;
    expect(cheapest).toBeTruthy();
    if (!cheapest) return;
    const odds = Math.round(cheapest.probabilityC * 100);
    const counted = Math.round(cheapest.capCounted.mid);
    expect(sample).toContain(formatRange(cheapest.cost));
    expect(sample).toContain(`${odds}% chance of C`);
    expect(sample).toContain(`<!-- ring:${odds} -->`);
    expect(sample).toContain(
      `<!-- ladder:${plan.snapshot.sapCurrent},${Math.round(cheapest.expectedSap)} -->`,
    );
    expect(sample).toContain(`<strong>${formatGbp(counted)}</strong> of your £10,000 cap`);
    // The four tiles below reuse the same figures.
    expect(home.match(new RegExp(`<!-- ring:${odds} -->`, "g"))).toHaveLength(2);
    expect(home.match(new RegExp(`<!-- cap:${counted},10000 -->`, "g"))).toHaveLength(2);
    expect(home).toContain(`<!-- dots:${plan.evaluatedPlans} -->`);
    expect(home.replace(/\s+/g, " ")).toContain(`We test them all: ${plan.evaluatedPlans} for`);
    const measures = plan.measures.filter((m) => cheapest.measureIds.includes(m.id));
    for (const m of measures) {
      expect(sample).toContain(`+${m.uplift} points`);
      expect(sample).toContain(formatRange(m.cost));
    }
    // The measures, plus the new EPC that records them.
    expect(sample.match(/ledger__name/g)).toHaveLength(measures.length + plan.fixedCosts.length);
  });

  it("keeps the Google Search Console verification tag on the home page", () => {
    const home = readFileSync(join(webRoot, "index.html"), "utf8");
    expect(home).toMatch(/<meta name="google-site-verification" content="[\w-]{20,}" \/>/);
  });

  describe.each(pages.map((p) => [relative(webRoot, p), p]))("%s", (_name, file) => {
    const html = readFileSync(file, "utf8");

    it("has no mis-encoded characters", () => {
      expect(html).not.toMatch(/Â|â€|Ã/);
    });

    it("declares British English, a title and a description", () => {
      expect(html).toContain('<html lang="en-GB">');
      expect(html).toMatch(/<title>[^<]{10,}<\/title>/);
      if (!file.endsWith("404.html")) expect(html).toMatch(/<meta\s+name="description"/);
    });

    it("has no inline styles or inline scripts (strict CSP)", () => {
      expect(html).not.toMatch(/\sstyle="/);
      expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/);
    });

    it("draws each bar to the figure printed beside it", () => {
      for (const row of html.match(/<tr>(?:(?!<\/tr>)[\s\S])*<!-- bar:[\s\S]*?<\/tr>/g) ?? []) {
        const value = /<!-- bar:(\d+) -->/.exec(row)?.[1];
        expect(row).toContain(`>${value}%<`);
      }
      const parts = /<!-- share:([\d,]+) -->/.exec(html)?.[1]?.split(",") ?? [];
      for (const part of parts) expect(html).toContain(`<strong>${part}%</strong>`);
    });

    it("uses the shared header and footer", () => {
      expect(html).toContain("<!-- include:header -->");
      expect(html).toContain("<!-- include:footer -->");
    });
  });
});
