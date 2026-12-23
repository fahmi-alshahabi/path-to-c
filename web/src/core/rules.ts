import { BAND_FLOOR } from "./bands";
import type { PropertySnapshot } from "./epc";

/**
 * Minimum energy efficiency standards (MEES) for privately rented homes in England and Wales,
 * as confirmed in the January 2026 government response. Every constant is cited in
 * docs/REGULATIONS.md; change that file first when the rules change.
 */
export const RULES = {
  lastChecked: "2026-12-23",
  source: {
    title:
      "Improving the energy performance of privately rented homes: government response (Jan 2026)",
    url: "https://assets.publishing.service.gov.uk/media/69722b193f2908a349040547/prs-homes-energy-performance-government-response.pdf",
  },
  /** EER C must be shown on an EPC before 1 Oct 2029 (i.e. by 30 Sep 2029 inclusive). */
  legacyRouteLastDay: "2029-09-30",
  higherStandardFrom: "2030-10-01",
  spendCountsFrom: "2025-10-01",
  costCapGbp: 10_000,
  propertyValueAdjustmentBelowGbp: 100_000,
  propertyValueAdjustmentRate: 0.1,
  maxFineGbp: 30_000,
  epcValidityYears: 10,
  currentMinimumSap: BAND_FLOOR.E,
  targetSap: BAND_FLOOR.C,
  boilerUpgradeSchemeGbp: 7_500,
  /** Typical price of a domestic EPC; counts towards the cap when needed to meet MEES. */
  newEpcCostGbp: { low: 60, high: 120 },
} as const;

const DAY_MS = 86_400_000;

export function parseIsoDate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new RangeError(`Invalid ISO date: ${iso}`);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Adds whole years; 29 February rolls back to 28 February in non-leap years. */
export function addYears(iso: string, years: number): string {
  const d = parseIsoDate(iso);
  const target = new Date(Date.UTC(d.getUTCFullYear() + years, d.getUTCMonth(), 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), lastDay));
  return toIsoDate(target);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseIsoDate(toIso).getTime() - parseIsoDate(fromIso).getTime()) / DAY_MS);
}

export function epcExpiry(lodgedOn: string): string {
  return addYears(lodgedOn, RULES.epcValidityYears);
}

const LONG_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2033-05-01" → "1 May 2033", for messages people read. */
export function formatLongDate(iso: string): string {
  return LONG_DATE.format(parseIsoDate(iso));
}

export interface CostCap {
  capGbp: number;
  basis: "standard" | "property-value-adjustment";
}

/** £10,000, or 10% of value for homes worth less than £100,000. */
export function costCap(propertyValueGbp?: number | null): CostCap {
  if (
    propertyValueGbp !== null &&
    propertyValueGbp !== undefined &&
    Number.isFinite(propertyValueGbp) &&
    propertyValueGbp > 0 &&
    propertyValueGbp < RULES.propertyValueAdjustmentBelowGbp
  ) {
    return {
      capGbp: Math.round(propertyValueGbp * RULES.propertyValueAdjustmentRate),
      basis: "property-value-adjustment",
    };
  }
  return { capGbp: RULES.costCapGbp, basis: "standard" };
}

export type ComplianceStatus =
  | "locked-in"
  | "renew-before-cutoff"
  | "epc-expired"
  | "below-c"
  | "below-e"
  | "legacy-route-closed";

export interface Deadline {
  date: string;
  label: string;
  daysLeft: number;
}

export interface ComplianceAssessment {
  status: ComplianceStatus;
  headline: string;
  detail: string;
  epcExpiresOn: string | null;
  urgent: boolean;
  deadlines: Deadline[];
}

export function assessCompliance(snapshot: PropertySnapshot, today: string): ComplianceAssessment {
  const sap = Math.round(snapshot.sapCurrent);
  const expires = snapshot.lodgedOn ? epcExpiry(snapshot.lodgedOn) : null;
  const expired = expires !== null && expires < today;
  const legacyOpen = today <= RULES.legacyRouteLastDay;

  const deadlines: Deadline[] = [];
  if (legacyOpen) {
    deadlines.push({
      date: RULES.legacyRouteLastDay,
      label: "Last day to lock in compliance with an EPC showing C on today's rating",
      daysLeft: daysBetween(today, RULES.legacyRouteLastDay),
    });
  }
  deadlines.push({
    date: RULES.higherStandardFrom,
    label: "All private tenancies must meet the higher standard",
    daysLeft: daysBetween(today, RULES.higherStandardFrom),
  });
  if (expires && !expired) {
    deadlines.push({
      date: expires,
      label: "Your current EPC expires",
      daysLeft: daysBetween(today, expires),
    });
  }
  deadlines.sort((a, b) => a.date.localeCompare(b.date));

  const base = { epcExpiresOn: expires, deadlines };

  if (sap < RULES.currentMinimumSap) {
    return {
      ...base,
      status: "below-e",
      urgent: true,
      headline: "Below band E: it is already unlawful to let this property",
      detail:
        "Under the current rules a privately rented home must be band E or above unless a valid exemption is registered. Fix this first; the plan below also gets you to C.",
    };
  }

  if (expired) {
    return {
      ...base,
      status: "epc-expired",
      urgent: sap < RULES.targetSap,
      headline: "This EPC has expired",
      detail: legacyOpen
        ? "You need a valid EPC to let the property. If a new EPC shows C before 1 October 2029, it counts as compliant until it expires."
        : "You need a valid EPC to let the property. Compliance is now judged on the new EPC ratings.",
    };
  }

  if (sap >= RULES.targetSap) {
    const lodgedInTime =
      snapshot.lodgedOn !== null && snapshot.lodgedOn <= RULES.legacyRouteLastDay;
    if (lodgedInTime && expires !== null && expires > RULES.legacyRouteLastDay) {
      return {
        ...base,
        status: "locked-in",
        urgent: false,
        headline: "Already band C: compliant until this EPC expires",
        detail: `An EPC showing C on today's rating, lodged before 1 October 2029, counts as meeting the higher standard until it expires on ${formatLongDate(expires)}. After that, the home must meet the standard on the new EPC ratings.`,
      };
    }
    return {
      ...base,
      status: "renew-before-cutoff",
      urgent: false,
      headline: "Band C now, but this EPC expires before the 2029 cut-off",
      detail:
        "Commission a new EPC before 1 October 2029. If it still shows C, the property is compliant for that EPC's full 10 years.",
    };
  }

  if (!legacyOpen) {
    return {
      ...base,
      status: "legacy-route-closed",
      urgent: true,
      headline: "Below C after the 2029 cut-off",
      detail:
        "The route of locking in C on today's rating closed on 30 September 2029. Compliance is now judged on the new EPC ratings; use this plan as a guide only and commission a new EPC before starting works.",
    };
  }

  const short = RULES.targetSap - sap;
  return {
    ...base,
    status: "below-c",
    urgent: false,
    headline: `Band ${snapshot.bandCurrent} today: ${short} SAP ${short === 1 ? "point" : "points"} short of C`,
    detail:
      "Reach C and lodge a new EPC by 30 September 2029, and the property counts as compliant until that EPC expires, potentially into 2039.",
  };
}

export interface ExemptionInfo {
  id:
    | "high-cost"
    | "all-improvements-made"
    | "cost-cap"
    | "property-value-adjustment"
    | "solid-wall-insulation"
    | "negative-impacts"
    | "third-party-consent"
    | "new-landlord";
  name: string;
  when: string;
  validFor: string;
}

export const EXEMPTIONS: readonly ExemptionInfo[] = [
  {
    id: "high-cost",
    name: "High-cost exemption",
    when: "Even the cheapest recommended improvement would cost more than the cap (including VAT).",
    validFor: "5 years",
  },
  {
    id: "all-improvements-made",
    name: "All relevant improvements made",
    when: "Every recommended improvement is done and the property is still below the standard.",
    validFor: "5 years",
  },
  {
    id: "cost-cap",
    name: "Cost cap exemption",
    when: "You have spent up to the cap on relevant measures (since 1 October 2025), or the next cheapest measure would take you over it.",
    validFor: "10 years",
  },
  {
    id: "property-value-adjustment",
    name: "Property value adjustment",
    when: "The home is worth less than £100,000, so the cap is 10% of its value.",
    validFor: "10 years",
  },
  {
    id: "solid-wall-insulation",
    name: "Solid wall insulation exemption",
    when: "You choose not to install solid wall insulation and record that decision.",
    validFor: "5 years",
  },
  {
    id: "negative-impacts",
    name: "Negative impacts exemption",
    when: "Evidence shows a measure would harm the property or reduce its value.",
    validFor: "10 years",
  },
  {
    id: "third-party-consent",
    name: "Third-party consent exemption",
    when: "A tenant, superior landlord, freeholder or planning authority refuses consent.",
    validFor: "5 years",
  },
  {
    id: "new-landlord",
    name: "New landlord exemption",
    when: "You recently became the landlord of an already-tenanted property.",
    validFor: "6 months",
  },
];
