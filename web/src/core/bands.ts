/**
 * EPC energy efficiency bands for the SAP-based Energy Efficiency Rating (EER).
 * Thresholds are the standard EPC bands used on every domestic certificate.
 */
export type Band = "A" | "B" | "C" | "D" | "E" | "F" | "G";

export const BANDS: readonly Band[] = ["A", "B", "C", "D", "E", "F", "G"];

/** Lowest SAP rating that falls inside each band. */
export const BAND_FLOOR: Readonly<Record<Band, number>> = {
  A: 92,
  B: 81,
  C: 69,
  D: 55,
  E: 39,
  F: 21,
  G: 1,
};

/** Ratings are whole numbers; a modelled 68.5 or above rounds to C. */
export const C_THRESHOLD_CONTINUOUS = 68.5;

export function sapToBand(sap: number): Band {
  const rounded = Math.round(sap);
  for (const band of BANDS) {
    if (rounded >= BAND_FLOOR[band]) return band;
  }
  return "G";
}

export function isBand(value: unknown): value is Band {
  return typeof value === "string" && (BANDS as readonly string[]).includes(value);
}

/** Points needed to reach the bottom of band C (0 if already there). */
export function pointsToC(sap: number): number {
  return Math.max(0, BAND_FLOOR.C - Math.round(sap));
}
