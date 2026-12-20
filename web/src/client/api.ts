import type { PropertySnapshot } from "../core/epc";

export interface SearchHit {
  certificateNumber: string;
  address: string;
  band: string | null;
  lodgedOn: string | null;
}

export interface SearchResponse {
  postcode: string;
  results: SearchHit[];
}

export class ApiError extends Error {
  override name = "ApiError";
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { Accept: "application/json" }, signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      "We couldn't connect. Check your internet connection and try again.",
      0,
      "network",
    );
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Non-JSON error pages are handled below.
  }
  if (!response.ok) {
    const error = (body as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(
      error?.message ?? "Something went wrong. Please try again.",
      response.status,
      error?.code ?? `http_${response.status}`,
    );
  }
  return body as T;
}

export function searchPostcode(postcode: string, signal?: AbortSignal): Promise<SearchResponse> {
  return getJson(`/api/epc/search?postcode=${encodeURIComponent(postcode)}`, signal);
}

export function fetchCertificate(number: string, signal?: AbortSignal): Promise<PropertySnapshot> {
  return getJson(`/api/epc/certificate/${encodeURIComponent(number)}`, signal);
}
