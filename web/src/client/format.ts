const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2024-03-14" → "14 Mar 2024". Returns the input unchanged if it is not an ISO date. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "unknown date";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  return DATE.format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
}

export function formatPercent(probability: number): string {
  const pct = Math.round(probability * 100);
  if (pct >= 99) return "99%+";
  if (pct <= 1) return "under 1%";
  return `${pct}%`;
}

/**
 * A percentage with the article that fits how it's read aloud: "a 70%" but "an 80%", "an 8%",
 * "an 11%" and "an 18%". Followed by a noun: `${percentWithArticle(p)} chance`.
 */
export function percentWithArticle(probability: number): string {
  const text = formatPercent(probability);
  if (text.startsWith("under")) return "less than a 1%";
  return `${/^(8|11%|18%)/.test(text) ? "an" : "a"} ${text}`;
}

export function upperFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function plural(n: number, one: string, many: string): string {
  return `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
