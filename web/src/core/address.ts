/**
 * Display helpers for register addresses, e.g. ["3", "Effingham Road", "BRISTOL"]
 * → "3 Effingham Road, Bristol".
 */

const SMALL_WORDS = new Set(["upon", "on", "in", "under", "by", "le", "the", "of", "and"]);

function titleCaseIfShouting(part: string): string {
  if (!/[A-Z]/.test(part) || part !== part.toUpperCase() || part.length <= 3) return part;
  return part
    .toLowerCase()
    .split(/(\s+|-)/)
    .map((word, i) =>
      i > 0 && SMALL_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join("");
}

export function formatAddressParts(parts: ReadonlyArray<string | null | undefined>): string {
  const clean = parts
    .map((p) => (typeof p === "string" ? p.trim() : ""))
    .filter((p) => p !== "")
    .map(titleCaseIfShouting);
  const out: string[] = [];
  for (const part of clean) {
    const previous = out[out.length - 1];
    // "3" + "Effingham Road" reads better as "3 Effingham Road".
    if (previous !== undefined && /^\d+[A-Za-z]?$/.test(previous)) {
      out[out.length - 1] = `${previous} ${part}`;
    } else {
      out.push(part);
    }
  }
  return out.join(", ");
}
