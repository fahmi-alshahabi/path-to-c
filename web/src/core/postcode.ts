/**
 * UK postcode helpers. Shared by the browser (instant feedback) and the worker (validation).
 * The pattern accepts every valid format, including GIR 0AA; it does not prove a postcode exists.
 */
const POSTCODE = /^(GIR ?0AA|[A-PR-UWYZ][A-HK-Y]?\d[A-Z\d]? ?\d[ABD-HJLNP-UW-Z]{2})$/;

export function normalisePostcode(raw: string): string | null {
  const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (compact.length < 5 || compact.length > 7) return null;
  const spaced = `${compact.slice(0, -3)} ${compact.slice(-3)}`;
  return POSTCODE.test(spaced) ? spaced : null;
}

/** "BS1 4DJ" → "BS1": safe to log without identifying a street. */
export function outwardCode(postcode: string): string {
  return postcode.split(" ")[0] ?? "";
}

/** Postcode areas whose EPCs live on other registers, under different rules. */
const SCOTLAND = new Set([
  "AB",
  "DD",
  "DG",
  "EH",
  "FK",
  "G",
  "HS",
  "IV",
  "KA",
  "KW",
  "KY",
  "ML",
  "PA",
  "PH",
  "TD",
  "ZE",
]);
const CROWN_DEPENDENCIES = new Set(["GY", "JE", "IM"]);

export type Region = "england-wales" | "scotland" | "northern-ireland" | "crown-dependency";

/**
 * Which EPC register a postcode belongs to, by its area letters ("G12 8QQ" → "G",
 * "GU1 1AA" → "GU"). Path to C covers England and Wales only. TD is mostly Scottish but
 * includes Berwick-upon-Tweed (TD15), which is in England.
 */
export function registerRegion(postcode: string): Region {
  const area = /^[A-Z]+/.exec(postcode.toUpperCase())?.[0] ?? "";
  if (area === "BT") return "northern-ireland";
  if (CROWN_DEPENDENCIES.has(area)) return "crown-dependency";
  if (SCOTLAND.has(area) && !postcode.toUpperCase().startsWith("TD15")) return "scotland";
  return "england-wales";
}

const CERTIFICATE_NUMBER = /^\d{4}-\d{4}-\d{4}-\d{4}-\d{4}$/;

export function isCertificateNumber(value: string): boolean {
  return CERTIFICATE_NUMBER.test(value);
}
