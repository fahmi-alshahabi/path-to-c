import { BANDS, type Band, sapToBand } from "../core/bands";

/**
 * The energy certificate's rating ladder as plain shapes. The planner draws it with Preact
 * and the build draws it into the home page (scripts/charts.ts), so both always match.
 */

const RANGES: Record<Band, string> = {
  A: "92+",
  B: "81–91",
  C: "69–80",
  D: "55–68",
  E: "39–54",
  F: "21–38",
  G: "1–20",
};

const FILLS: Record<Band, string> = {
  A: "#008054",
  B: "#19b459",
  C: "#8dce46",
  D: "#ffd500",
  E: "#fcaa65",
  F: "#ef8023",
  G: "#e9153b",
};

const LIGHT_TEXT = new Set<Band>(["A", "G"]);
const ROW = 34;
const GAP = 6;
const TOP = 34;
const POINTER = 68;

export interface LadderBar {
  band: Band;
  range: string;
  fill: string;
  ink: string;
  points: string;
  y: number;
  letterX: number;
}

export interface LadderPointer {
  label: "Now" | "Plan";
  value: number;
  fill: string;
  ink: string;
  points: string;
  x: number;
  y: number;
}

export interface Ladder {
  viewBox: string;
  title: string;
  bars: LadderBar[];
  pointers: LadderPointer[];
}

const ink = (band: Band) => (LIGHT_TEXT.has(band) ? "#ffffff" : "#111111");

export function ladder(current: number, planned: number | null): Ladder {
  const bars = BANDS.map((band, i) => {
    const y = TOP + i * (ROW + GAP);
    const width = 116 + i * 27;
    return {
      band,
      range: RANGES[band],
      fill: FILLS[band],
      ink: ink(band),
      points: `0,${y} ${width - 13},${y} ${width},${y + ROW / 2} ${width - 13},${y + ROW} 0,${y + ROW}`,
      y,
      letterX: width - 20,
    };
  });
  const pointer = (label: "Now" | "Plan", sap: number, x: number): LadderPointer => {
    const band = sapToBand(sap);
    const y = TOP + BANDS.indexOf(band) * (ROW + GAP);
    return {
      label,
      value: Math.round(sap),
      fill: FILLS[band],
      ink: ink(band),
      points: `${x},${y + ROW / 2} ${x + 13},${y} ${x + POINTER},${y} ${x + POINTER},${y + ROW} ${x + 13},${y + ROW}`,
      x: x + POINTER / 2 + 5,
      y,
    };
  };
  const pointers = [pointer("Now", current, 306)];
  if (planned !== null) pointers.push(pointer("Plan", planned, 386));
  return {
    viewBox: `0 0 454 ${TOP + BANDS.length * (ROW + GAP) - GAP}`,
    title:
      planned === null
        ? `Energy rating ${Math.round(current)}, band ${sapToBand(current)}`
        : `Energy rating now ${Math.round(current)} (band ${sapToBand(current)}); plan estimate ${Math.round(planned)} (band ${sapToBand(planned)})`,
    bars,
    pointers,
  };
}
