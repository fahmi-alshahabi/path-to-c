/** Works out which postcode area someone means from a postcode, or a town's or county's name. */

export interface NamedArea {
  /** The letters its postcodes start with, such as "BS". */
  code: string;
  name: string;
  places: readonly string[];
}

export type AreaMatch =
  | { kind: "one"; code: string }
  | { kind: "several"; codes: string[] }
  /** Scotland, Northern Ireland and the islands, which these figures don't cover. */
  | { kind: "elsewhere" }
  | { kind: "none" };

const ELSEWHERE = new Set("AB BT DD DG EH FK G GY HS IM IV JE KA KW KY ML PA PH ZE".split(" "));
/** Shorter than this, the start of a name matches too much to be useful. */
const MIN_LETTERS = 3;
/** Enough for Yorkshire, which has ten areas. */
const MAX_CHOICES = 10;

/** "St. Leonards-on-Sea" and "st leonards on sea" → the same text. */
export function plainText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f.'’]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\bsaint\b/g, "st")
    .trim();
}

/** The letters of a postcode anywhere in the text, or the text itself if it's just letters. */
function areaLetters(query: string): string | null {
  const text = query.trim().toUpperCase();
  const letters =
    /(?:^|[^A-Z0-9])([A-Z]{1,2})[0-9][A-Z0-9]?(?:\s*[0-9][A-Z]{2})?(?![A-Z0-9])/.exec(text) ??
    /^([A-Z]{1,2})$/.exec(text);
  return letters?.[1] ?? null;
}

export function findArea(query: string, areas: readonly NamedArea[]): AreaMatch {
  const letters = areaLetters(query);
  if (letters) {
    if (areas.some((a) => a.code === letters)) return { kind: "one", code: letters };
    return { kind: ELSEWHERE.has(letters) ? "elsewhere" : "none" };
  }
  const wanted = plainText(query);
  if (!wanted) return { kind: "none" };
  const matching = (test: (name: string) => boolean) =>
    areas
      .filter((a) => [a.name, ...a.places].some((place) => test(plainText(place))))
      .map((a) => a.code);

  let codes = matching((name) => name === wanted);
  if (codes.length === 0 && wanted.length >= MIN_LETTERS) {
    codes = matching((name) => ` ${name}`.includes(` ${wanted}`));
  }
  const [only] = codes;
  if (codes.length > MAX_CHOICES || only === undefined) return { kind: "none" };
  return codes.length === 1 ? { kind: "one", code: only } : { kind: "several", codes };
}
