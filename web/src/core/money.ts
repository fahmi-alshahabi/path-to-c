export interface CostRange {
  low: number;
  high: number;
}

const NUMBER = /£?\s*([\d,]+(?:\.\d+)?)\s*(k)?/gi;

/**
 * Parses EPC indicative cost strings such as "£220 - £250", "£4,000 - £7,000",
 * "£100", "£1.2k - £2k" or "Up to £350". Returns null when no amount is present.
 */
export function parseIndicativeCost(raw: unknown): CostRange | null {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return { low: raw, high: raw };
  }
  if (typeof raw !== "string") return null;
  const values: number[] = [];
  for (const match of raw.matchAll(NUMBER)) {
    const digits = match[1];
    if (!digits) continue;
    let value = Number.parseFloat(digits.replace(/,/g, ""));
    if (match[2]) value *= 1000;
    if (Number.isFinite(value)) values.push(value);
  }
  if (values.length === 0) return null;
  const low = Math.min(...values);
  const high = Math.max(...values);
  if (/up to/i.test(raw) && values.length === 1) return { low: 0, high };
  return { low, high };
}

export function midpoint(range: CostRange): number {
  return (range.low + range.high) / 2;
}

const GBP = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

export function formatGbp(value: number): string {
  return GBP.format(Math.round(value));
}

export function formatRange(range: CostRange): string {
  if (Math.round(range.low) === Math.round(range.high)) return formatGbp(range.low);
  return `${formatGbp(range.low)}–${formatGbp(range.high)}`;
}
