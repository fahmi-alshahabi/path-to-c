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

/** A Durable Object namespace, reduced to what the usage counter needs. */
export interface CounterNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(input: string, init?: RequestInit): Promise<Response> };
}

export interface Env {
  ASSETS?: AssetsFetcher;
  /** Secret: bearer token for the GOV.UK EPC API (wrangler secret put EPC_API_TOKEN). */
  EPC_API_TOKEN?: string;
  EPC_API_BASE?: string;
  APP_VERSION?: string;
  RATE_LIMITER?: RateLimiter;
  /** The usage counter Durable Object (ADR-013). */
  COUNTER?: CounterNamespace;
  /** Secret: bearer token for reading usage counts at /api/stats (scripts/stats.mjs). */
  STATS_TOKEN?: string;
}

export const DEFAULT_EPC_API_BASE = "https://api.get-energy-performance-data.communities.gov.uk";
