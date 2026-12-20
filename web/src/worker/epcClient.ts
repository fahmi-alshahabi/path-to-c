import { formatAddressParts } from "../core/address";
import { DEFAULT_EPC_API_BASE, type Env } from "./env";

/** Errors the API layer turns into HTTP responses. */
export class UpstreamError extends Error {
  override name = "UpstreamError";
  constructor(
    message: string,
    readonly status: number,
    readonly upstreamStatus: number | null,
    readonly code: string,
  ) {
    super(message);
  }
}

export interface SearchHit {
  certificateNumber: string;
  address: string;
  band: string | null;
  lodgedOn: string | null;
}

const TIMEOUT_MS = 8000;

async function call(env: Env, path: string): Promise<unknown> {
  const token = env.EPC_API_TOKEN?.trim();
  if (!token) {
    throw new UpstreamError("EPC lookup is not configured", 503, null, "not_configured");
  }
  const url = `${env.EPC_API_BASE ?? DEFAULT_EPC_API_BASE}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "User-Agent": "PathToC/1.0",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    throw new UpstreamError(
      timedOut ? "The EPC register took too long to respond" : "Could not reach the EPC register",
      504,
      null,
      timedOut ? "upstream_timeout" : "upstream_unreachable",
    );
  }

  if (response.status === 404) {
    throw new UpstreamError("Nothing found on the EPC register", 404, 404, "not_found");
  }
  if (response.status === 429) {
    throw new UpstreamError(
      "The EPC register is busy; try again shortly",
      503,
      429,
      "upstream_busy",
    );
  }
  if (response.status === 401 || response.status === 403) {
    throw new UpstreamError(
      "EPC lookup is temporarily unavailable",
      502,
      response.status,
      "upstream_auth",
    );
  }
  if (!response.ok) {
    throw new UpstreamError(
      "The EPC register returned an error",
      502,
      response.status,
      "upstream_error",
    );
  }
  try {
    return await response.json();
  } catch {
    throw new UpstreamError(
      "The EPC register sent an unreadable response",
      502,
      response.status,
      "upstream_parse",
    );
  }
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/** Sorts "2 High St" before "10 High St" and "Flat 2" before "Flat 10". */
const collator = new Intl.Collator("en-GB", { numeric: true, sensitivity: "base" });

export async function searchByPostcode(env: Env, postcode: string): Promise<SearchHit[]> {
  const body = await call(
    env,
    `/api/domestic/search?postcode=${encodeURIComponent(postcode)}&page_size=200`,
  );
  const rows = (body as { data?: unknown }).data;
  if (!Array.isArray(rows)) return [];

  // Keep the most recent certificate per property (UPRN, or address when UPRN is missing).
  const latest = new Map<string, SearchHit & { key: string }>();
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    const certificateNumber = text(r.certificateNumber);
    if (!certificateNumber) continue;
    const address = formatAddressParts(
      ["addressLine1", "addressLine2", "addressLine3", "addressLine4", "postTown"].map((k) =>
        text(r[k]),
      ),
    );
    const lodgedOn = text(r.registrationDate)?.slice(0, 10) ?? null;
    const key = text(String(r.uprn ?? "")) ?? address.toLowerCase();
    const hit = {
      key,
      certificateNumber,
      address: address || "Address not recorded",
      band: text(r.currentEnergyEfficiencyBand),
      lodgedOn,
    };
    const existing = latest.get(key);
    if (!existing || (lodgedOn ?? "") > (existing.lodgedOn ?? "")) latest.set(key, hit);
  }

  return [...latest.values()]
    .map(({ key: _key, ...hit }) => hit)
    .sort((a, b) => collator.compare(a.address, b.address));
}

export async function fetchCertificate(env: Env, certificateNumber: string): Promise<unknown> {
  return call(env, `/api/certificate?certificate_number=${encodeURIComponent(certificateNumber)}`);
}
