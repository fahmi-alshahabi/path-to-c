/**
 * Charts drawn at build time as attribute-only SVG, so they pass the strict CSP and need no
 * script. Pages place them with comments:
 *
 *   <!-- bar:43 -->            one horizontal bar, 43% long (the figure sits beside it as text)
 *   <!-- share:53,30,17 -->    one bar split into three parts of a whole
 *   <!-- chart:calibration --> predicted against actual, from data/study/backtest.json
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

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

const INK = "#0f272f";
const MUTED = "#566a70";
const RULE = "#d6dedd";
/** Two shades of one green, checked for colour-blind separation; both carry labels. */
const PREDICTED = "#5cc68c";
const ACTUAL = "#0f7a4a";
/** Within the cap, over the cap, out of reach. */
export const SHARE_COLOURS = ["#9ad750", "#f3cb3a", "#e08a7c"] as const;

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function bar(percent: number): string {
  const width = Math.max(0, Math.min(100, percent));
  return `<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="100" height="10" fill="#eef1ec"/><rect width="${width}" height="10" fill="#9ad750"/></svg>`;
}

export function share(parts: readonly number[]): string {
  const total = parts.reduce((a, b) => a + b, 0);
  let x = 0;
  const rects = parts.map((part, i) => {
    const width = (100 * part) / total;
    // A thin gap of page colour keeps neighbouring parts apart.
    const rect = `<rect x="${x.toFixed(2)}" width="${(width - (i < parts.length - 1 ? 0.5 : 0)).toFixed(2)}" height="10" fill="${SHARE_COLOURS[i % SHARE_COLOURS.length]}"/>`;
    x += width;
    return rect;
  });
  return `<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">${rects.join("")}</svg>`;
}

/** The small colour key beside each part's text. */
export function key(index: number): string {
  return `<svg viewBox="0 0 10 10" aria-hidden="true" focusable="false"><rect width="10" height="10" fill="${SHARE_COLOURS[index % SHARE_COLOURS.length]}"/></svg>`;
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
  return html
    .replace(/<!--\s*bar:([\d.]+)\s*-->/g, (_match, value: string) => bar(Number(value)))
    .replace(/<!--\s*key:(\d)\s*-->/g, (_match, index: string) => key(Number(index)))
    .replace(/<!--\s*share:([\d.,]+)\s*-->/g, (_match, list: string) =>
      share(list.split(",").map(Number)),
    )
    .replace(/<!--\s*chart:([\w-]+)\s*-->/g, (_match, name: string) => {
      if (name !== "calibration") throw new Error(`Unknown chart: ${name}`);
      return calibrationChart(study.calibration);
    });
}
