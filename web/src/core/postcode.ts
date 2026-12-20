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

const CERTIFICATE_NUMBER = /^\d{4}-\d{4}-\d{4}-\d{4}-\d{4}$/;

export function isCertificateNumber(value: string): boolean {
  return CERTIFICATE_NUMBER.test(value);
}
