/**
 * Charts drawn at build time as attribute-only SVG, so they pass the strict CSP and need no
 * script. Pages place them with comments:
 *
 *   <!-- bar:43 -->            one horizontal bar, 43% long (the figure sits beside it as text)
 *   <!-- share:53,30,17 -->    one bar split into three or four parts of a whole
 *   <!-- area-bar:64,19,17 --> an area's rentals: at C, likely within the cap, unlikely to
 *   <!-- key:0,3 -->           the colour key for the first of a bar's three parts
 *   <!-- ring:85 -->           a ring filled to 85%, with the figure inside
 *   <!-- cap:1715,10000 -->    how much of the cost cap a plan uses
 *   <!-- dots:127 -->          every combination tried, with the chosen one picked out
 *   <!-- ladder:58,72 -->      the certificate's rating ladder, now and planned
 *   <!-- chart:calibration --> predicted against actual, from data/study/backtest.json
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ladder } from "../src/client/ladder.ts";

export interface CalibrationBin {
  from: number;
  to: number;
  n: number;
  meanPredicted: number;
  observedShareC: number;
}

export interface Study {
  calibration: CalibrationBin[];
}

export function loadStudy(dir: string): Study {
  const backtest = JSON.parse(readFileSync(join(dir, "backtest.json"), "utf8")) as {
    calibration: { inSequence: { bins: CalibrationBin[] } };
  };
  return { calibration: backtest.calibration.inSequence.bins };
}

const INK = "#15191b";
const MUTED = "#5d676c";
const RULE = "#e1e5e6";
const TRACK = "#e9edee";
const ACCENT = "#0b7350";
/** Two shades of one green, checked for colour-blind separation; both carry labels. */
const PREDICTED = "#5cc68c";
const ACTUAL = "#0f7a4a";
/**
 * Three parts: within the cap, over the cap, out of reach. Four parts put "at C already"
 * first, so "within the cap" takes a lighter green. Neighbours are checked for colour-blind
 * separation, and every part has its figure beside its key.
 */
export const SHARE_COLOURS: Readonly<Record<number, readonly string[]>> = {
  3: ["#0b7350", "#e0ad2e", "#cf6f63"],
  4: ["#0b7350", "#66c795", "#e0ad2e", "#cf6f63"],
};

function shareColour(index: number, parts: number): string {
  const colour = SHARE_COLOURS[parts]?.[index];
  if (!colour) throw new Error(`No colour for part ${index + 1} of ${parts}`);
  return colour;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function bar(percent: number): string {
  const width = Math.max(0, Math.min(100, percent));
  return `<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="100" height="10" fill="${TRACK}"/><rect width="${width}" height="10" fill="${ACCENT}"/></svg>`;
}

export function share(parts: readonly number[], outOf = parts.length): string {
  const total = parts.reduce((a, b) => a + b, 0);
  let x = 0;
  const rects = parts.map((part, i) => {
    const width = (100 * part) / total;
    // A thin gap of page colour keeps neighbouring parts apart.
    const rect = `<rect x="${x.toFixed(2)}" width="${(width - (i < parts.length - 1 ? 0.5 : 0)).toFixed(2)}" height="10" fill="${shareColour(i, outOf)}"/>`;
    x += width;
    return rect;
  });
  return `<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">${rects.join("")}</svg>`;
}

/** The small colour key beside each part's text. */
export function key(index: number, parts: number): string {
  return `<svg viewBox="0 0 10 10" aria-hidden="true" focusable="false"><rect width="10" height="10" fill="${shareColour(index, parts)}"/></svg>`;
}

/** A ring that fills clockwise from the top. The figure inside is real text in the image. */
export function ring(percent: number): string {
  return `<svg class="ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle class="ring__track" cx="50" cy="50" r="44"/><circle class="ring__value" cx="50" cy="50" r="44" stroke-dasharray="${(percent * 2.7646).toFixed(1)} 276.5" transform="rotate(-90 50 50)"/><text x="50" y="59" text-anchor="middle">${percent}%</text></svg>`;
}

export function capBar(used: number, cap: number): string {
  const width = Math.max(1.5, Math.min(100, (100 * used) / cap));
  return `<svg class="cap-bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="100" height="4" fill="${TRACK}"/><rect width="${width.toFixed(1)}" height="4" fill="${ACCENT}"/></svg>`;
}

/** One dot per combination tried, with the cheapest likely one picked out. */
export function dots(total: number): string {
  const columns = 16;
  const chosen = 57;
  const circles = Array.from({ length: total }, (_, i) => {
    const x = 10 + (i % columns) * 20;
    const y = 10 + Math.floor(i / columns) * 20;
    return i === chosen
      ? `<circle cx="${x}" cy="${y}" r="9" fill="${ACCENT}"/>`
      : `<circle cx="${x}" cy="${y}" r="4.5" fill="#c9d0d2"/>`;
  });
  return `<svg class="dots" viewBox="0 0 ${columns * 20} ${Math.ceil(total / columns) * 20}" aria-hidden="true" focusable="false">${circles.join("")}</svg>`;
}

export function ladderChart(current: number, planned: number): string {
  const { viewBox, title, bars, pointers } = ladder(current, planned);
  const barShapes = bars.map(
    (b) =>
      `<polygon points="${b.points}" fill="${b.fill}"/><text x="11" y="${b.y + 23}" font-size="14" font-weight="500" fill="${b.ink}">${b.range}</text><text x="${b.letterX}" y="${b.y + 25}" font-size="21" font-weight="700" text-anchor="end" fill="${b.ink}">${b.band}</text>`,
  );
  const pointerShapes = pointers.map(
    (p) =>
      `<text x="${p.x}" y="18" text-anchor="middle" font-size="15" font-weight="500" fill="currentColor">${p.label}</text><g class="ladder__${p.label.toLowerCase()}"><polygon points="${p.points}" fill="${p.fill}"/><text x="${p.x}" y="${p.y + 24}" font-size="19" font-weight="700" text-anchor="middle" fill="${p.ink}">${p.value}</text></g>`,
  );
  return `<svg class="ladder" viewBox="${viewBox}" role="img" aria-label="${title}" focusable="false">${barShapes.join("")}${pointerShapes.join("")}</svg>`;
}

function binLabel({ from, to }: CalibrationBin): string {
  if (from === 0) return `Under ${pct(to)}`;
  if (to === 1) return `${pct(from)} or more`;
  return `${Math.round(from * 100)}–${pct(to)}`;
}

/** The planner's average predicted chance of C against the share that reached it. */
export function calibrationChart(bins: readonly CalibrationBin[]): string {
  const width = 640;
  const left = 190;
  const right = 556;
  const top = 74;
  const row = 62;
  const bottom = top + row * bins.length;
  const x = (p: number) => Number((left + (right - left) * p).toFixed(1));
  const grid = [0, 0.5, 1]
    .map(
      (p) =>
        `<line x1="${x(p)}" x2="${x(p)}" y1="${top - 6}" y2="${bottom}" stroke="${RULE}" stroke-width="2"/><text x="${x(p)}" y="${bottom + 30}" text-anchor="middle" font-size="20" fill="${MUTED}">${pct(p)}</text>`,
    )
    .join("");
  const rows = bins
    .map((bin, i) => {
      const y = top + row * i + row / 2;
      const p = x(bin.meanPredicted);
      const a = x(bin.observedShareC);
      return `<text x="0" y="${y - 3}" font-size="21" font-weight="700" fill="${INK}">${binLabel(bin)}</text><text x="0" y="${y + 20}" font-size="19" fill="${MUTED}">${bin.n} homes</text><line x1="${p}" x2="${a}" y1="${y}" y2="${y}" stroke="${PREDICTED}" stroke-width="5"/><circle cx="${p}" cy="${y}" r="9" fill="#ffffff" stroke="${PREDICTED}" stroke-width="4"/><circle cx="${a}" cy="${y}" r="11" fill="${ACTUAL}" stroke="#ffffff" stroke-width="2"/><text x="${p - 18}" y="${y + 7}" text-anchor="end" font-size="20" fill="${MUTED}">${pct(bin.meanPredicted)}</text><text x="${a + 20}" y="${y + 7}" font-size="21" font-weight="700" fill="${INK}">${pct(bin.observedShareC)}</text>`;
    })
    .join("");
  const summary = bins
    .map((b) => `${pct(b.meanPredicted)} predicted, ${pct(b.observedShareC)} reached C`)
    .join("; ");
  return `<svg class="dumbbell" viewBox="0 0 ${width} ${bottom + 38}" role="img" aria-label="Predicted chance of C against the share of homes that reached it, in ${bins.length} groups: ${summary}." focusable="false"><circle cx="11" cy="16" r="8" fill="#ffffff" stroke="${PREDICTED}" stroke-width="4"/><text x="30" y="23" font-size="20" fill="${INK}">Planner's predicted chance</text><circle cx="330" cy="16" r="10" fill="${ACTUAL}"/><text x="350" y="23" font-size="20" fill="${INK}">Share that reached C</text>${grid}${rows}</svg>`;
}

/** Fills in every chart comment on a page. An unknown one fails the build. */
export function addCharts(html: string, study: Study): string {
  return (
    html
      .replace(/<!--\s*bar:([\d.]+)\s*-->/g, (_match, value: string) => bar(Number(value)))
      .replace(/<!--\s*key:(\d),(\d)\s*-->/g, (_match, index: string, parts: string) =>
        key(Number(index), Number(parts)),
      )
      .replace(/<!--\s*share:([\d.,]+)\s*-->/g, (_match, list: string) =>
        share(list.split(",").map(Number)),
      )
      // The first three of the four-part colours, so "at C already" is the same green everywhere.
      .replace(/<!--\s*area-bar:([\d,]+)\s*-->/g, (_match, list: string) =>
        share(list.split(",").map(Number), 4),
      )
      .replace(/<!--\s*ring:(\d+)\s*-->/g, (_match, percent: string) => ring(Number(percent)))
      .replace(/<!--\s*cap:(\d+),(\d+)\s*-->/g, (_match, used: string, cap: string) =>
        capBar(Number(used), Number(cap)),
      )
      .replace(/<!--\s*dots:(\d+)\s*-->/g, (_match, total: string) => dots(Number(total)))
      .replace(/<!--\s*ladder:(\d+),(\d+)\s*-->/g, (_match, now: string, plan: string) =>
        ladderChart(Number(now), Number(plan)),
      )
      .replace(/<!--\s*chart:([\w-]+)\s*-->/g, (_match, name: string) => {
        if (name !== "calibration") throw new Error(`Unknown chart: ${name}`);
        return calibrationChart(study.calibration);
      })
  );
}
