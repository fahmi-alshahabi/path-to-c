/**
 * Minimal binding types, declared locally so the worker compiles under both the
 * Workers runtime types and the DOM types used by the test suite.
 */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS?: AssetsFetcher;
  /** Secret: bearer token for the GOV.UK EPC API (wrangler secret put EPC_API_TOKEN). */
  EPC_API_TOKEN?: string;
  EPC_API_BASE?: string;
  APP_VERSION?: string;
  RATE_LIMITER?: RateLimiter;
}

export const DEFAULT_EPC_API_BASE = "https://api.get-energy-performance-data.communities.gov.uk";
