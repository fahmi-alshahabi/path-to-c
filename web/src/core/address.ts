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

const WORD_BREAK = /[\s,/-]+/;

/**
 * Whether an address matches what someone typed to narrow a long list. Every word typed must
 * start a word of the address, and numbers must match whole: "12" finds "Flat 12" and "12A",
 * not "Flat 120" or "112".
 */
export function addressMatches(address: string, query: string): boolean {
  const words = address.toLowerCase().split(WORD_BREAK).filter(Boolean);
  const tokens = query.toLowerCase().split(WORD_BREAK).filter(Boolean);
  return tokens.every((token) =>
    /^\d+$/.test(token)
      ? words.some(
          (w) =>
            w === token ||
            (w.length === token.length + 1 && /^\d+[a-z]$/.test(w) && w.startsWith(token)),
        )
      : words.some((w) => w.startsWith(token)),
  );
}

export function formatAddressParts(parts: ReadonlyArray<string | null | undefined>): string {
  const clean = parts
    // Register lines sometimes carry their own commas ("3," or "3, Effingham Road"). We add
    // commas between lines ourselves, and a house number reads better without one.
    .map((p) =>
      typeof p === "string"
        ? p
            .trim()
            .replace(/\s*,+$/, "")
            .replace(/^(\d+[A-Za-z]?)\s*,\s*/, "$1 ")
            .trim()
        : "",
    )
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
