import { sapToBand } from "../src/core/bands";
import type { PropertySnapshot, Recommendation } from "../src/core/epc";
import { MEASURES, type MeasureId } from "../src/core/measures";

/** A recommendation as the pipeline exports it (study.py `_recommendation`). */
export type ExportedRecommendation = Omit<Recommendation, "title" | "typicalSavingGbpPerYear">;

/** Rebuilds a planner input from an address-free pipeline export. */
export function toSnapshot(
  sapCurrent: number,
  recommendations: readonly ExportedRecommendation[],
  extra: { lodgedOn?: string | null; dwellingType?: string | null } = {},
): PropertySnapshot {
  return {
    certificateNumber: null,
    address: null,
    postcode: null,
    uprn: null,
    lodgedOn: extra.lodgedOn ?? null,
    sapCurrent,
    sapPotential: null,
    bandCurrent: sapToBand(sapCurrent),
    dwellingType: extra.dwellingType ?? null,
    floorAreaM2: null,
    tenure: "rented-private",
    mainsGas: null,
    features: {
      walls: null,
      roof: null,
      floor: null,
      windows: null,
      mainHeating: null,
      heatingControls: null,
      hotWater: null,
      lighting: null,
      secondaryHeating: null,
    },
    methodology: { schemaType: null, sapVersion: 10.2, isCurrentMethodology: true },
    recommendations: recommendations.map((r) => ({
      ...r,
      title: MEASURES[r.measureId as MeasureId]?.name ?? "Other",
      typicalSavingGbpPerYear: null,
    })),
  };
}

export function quantile(sorted: readonly number[], q: number): number | null {
  if (sorted.length === 0) return null;
  const pos = (sorted.length - 1) * q;
  const lo = sorted[Math.floor(pos)] ?? 0;
  const hi = sorted[Math.ceil(pos)] ?? 0;
  return lo + (hi - lo) * (pos - Math.floor(pos));
}

export function median(values: readonly number[]): number | null {
  return quantile(
    [...values].sort((a, b) => a - b),
    0.5,
  );
}
