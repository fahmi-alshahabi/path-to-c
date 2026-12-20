import raw from "./evidence.json" with { type: "json" };

/**
 * Headline results of the backtest against real before/after EPCs, written by
 * `web/scripts/backtest.ts` (docs/DATA_REPORT.md section 5). The app quotes these numbers,
 * so they always match the published analysis.
 */

export interface ErrorSummary {
  /** Homes in this group. */
  n: number;
  /** Mean of (actual − predicted) rating: positive means the planner was cautious. */
  meanError: number;
  medianAbsError: number;
  /** Share of outcomes inside the planner's own 90% range. */
  within90: number;
}

export interface SolarPvEvidence {
  /** Homes whose only change between two EPCs was installing the recommended solar PV. */
  homes: number;
  medianCertificateUplift: number;
  medianActualUplift: number;
  /** Median installed peak power where the second EPC records it. */
  medianInstalledKwp: number | null;
}

export interface Evidence {
  generatedOn: string | null;
  source: string;
  backtest: {
    pairs: number;
    inSequence: ErrorSummary;
    outOfOrderHeating: ErrorSummary;
  } | null;
  solarPv: SolarPvEvidence | null;
}

export const EVIDENCE: Evidence = raw as Evidence;
