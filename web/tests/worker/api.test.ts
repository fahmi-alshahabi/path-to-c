import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isCertificateNumber, normalisePostcode, outwardCode } from "../../src/core/postcode";
import type { Env } from "../../src/worker/env";
import { app } from "../../src/worker/index";
import terrace from "../fixtures/terrace-d58.json";

const ENV: Env = {
  EPC_API_TOKEN: "test-token",
  EPC_API_BASE: "https://epc.test",
  APP_VERSION: "test",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;
let logSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("postcode helpers", () => {
  it.each([
    ["bs14dj", "BS1 4DJ"],
    [" sw1a 1aa ", "SW1A 1AA"],
    ["M1 1AE", "M1 1AE"],
    ["GIR0AA", "GIR 0AA"],
  ])("normalises %j to %j", (raw, expected) => {
    expect(normalisePostcode(raw)).toBe(expected);
  });

  it.each([["12345"], [""], ["BS1"], ["QQ1 1AA"], ["BS1 4DJX"]])("rejects %j", (raw) => {
    expect(normalisePostcode(raw)).toBeNull();
  });

  it("validates certificate numbers and trims postcodes for logs", () => {
    expect(isCertificateNumber("0000-1111-2222-3333-4444")).toBe(true);
    expect(isCertificateNumber("0000-1111-2222-3333")).toBe(false);
    expect(isCertificateNumber("abcd-1111-2222-3333-4444")).toBe(false);
    expect(outwardCode("BS1 4DJ")).toBe("BS1");
  });
});

describe("GET /api/health", () => {
  it("reports whether EPC lookup is configured", async () => {
    const res = await app.request("/api/health", {}, {});
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ok", epcLookup: "not-configured" });
    expect(res.headers.get("X-Request-Id")).toMatch(/[0-9a-f-]{36}/);
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });
});

describe("GET /api/epc/search", () => {
  it("rejects invalid postcodes without calling the register", async () => {
    const res = await app.request("/api/epc/search?postcode=nope", {}, ENV);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: "invalid_postcode" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns the latest certificate per property, sorted naturally", async () => {
    fetchMock.mockResolvedValue(
      json({
        data: [
          {
            certificateNumber: "1111-1111-1111-1111-1111",
            addressLine1: "10 High Street",
            postTown: "Bristol",
            uprn: 10,
            registrationDate: "2020-01-01",
            currentEnergyEfficiencyBand: "D",
          },
          {
            certificateNumber: "2222-2222-2222-2222-2222",
            addressLine1: "10 High Street",
            postTown: "Bristol",
            uprn: 10,
            registrationDate: "2024-05-01",
            currentEnergyEfficiencyBand: "C",
          },
          {
            certificateNumber: "3333-3333-3333-3333-3333",
            addressLine1: "2 High Street",
            postTown: "Bristol",
            uprn: 2,
            registrationDate: "2019-01-01",
            currentEnergyEfficiencyBand: "E",
          },
          { addressLine1: "No certificate number" },
        ],
      }),
    );
    const res = await app.request("/api/epc/search?postcode=bs14dj", {}, ENV);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      postcode: string;
      results: Array<Record<string, unknown>>;
    };
    expect(body.postcode).toBe("BS1 4DJ");
    expect(body.results.map((r) => r.certificateNumber)).toEqual([
      "3333-3333-3333-3333-3333",
      "2222-2222-2222-2222-2222",
    ]);
    expect(body.results[1]).toEqual({
      certificateNumber: "2222-2222-2222-2222-2222",
      address: "10 High Street, Bristol",
      band: "C",
      lodgedOn: "2024-05-01",
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://epc.test/api/domestic/search?postcode=BS1%204DJ&page_size=200");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
    expect(res.headers.get("Cache-Control")).toContain("max-age=86400");
  });

  it("never logs the full postcode", async () => {
    fetchMock.mockResolvedValue(json({ data: [] }));
    await app.request("/api/epc/search?postcode=BS1%204DJ", {}, ENV);
    const logged = logSpy.mock.calls.map((call: unknown[]) => String(call[0])).join("\n");
    expect(logged).toContain('"outward":"BS1"');
    expect(logged).not.toContain("4DJ");
    expect(logged).not.toContain("test-token");
  });

  it.each([
    [500, 502, "upstream_error"],
    [429, 503, "upstream_busy"],
    [401, 502, "upstream_auth"],
    [404, 404, "not_found"],
  ])("maps upstream %i to %i", async (upstream, expected, code) => {
    fetchMock.mockResolvedValue(json({}, upstream));
    const res = await app.request("/api/epc/search?postcode=BS1%204DJ", {}, ENV);
    expect(res.status).toBe(expected);
    expect(await res.json()).toMatchObject({ error: { code } });
  });

  it("reports timeouts as 504", async () => {
    fetchMock.mockRejectedValue(Object.assign(new Error("timed out"), { name: "TimeoutError" }));
    const res = await app.request("/api/epc/search?postcode=BS1%204DJ", {}, ENV);
    expect(res.status).toBe(504);
  });

  it("says when lookup is not configured", async () => {
    const res = await app.request("/api/epc/search?postcode=BS1%204DJ", {}, {});
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: { code: "not_configured" } });
  });

  it("rate limits by IP when a limiter is bound", async () => {
    const env: Env = { ...ENV, RATE_LIMITER: { limit: async () => ({ success: false }) } };
    const res = await app.request(
      "/api/epc/search?postcode=BS1%204DJ",
      { headers: { "CF-Connecting-IP": "203.0.113.1" } },
      env,
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("60");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("GET /api/epc/certificate/:number", () => {
  it("validates the certificate number", async () => {
    const res = await app.request("/api/epc/certificate/12345", {}, ENV);
    expect(res.status).toBe(400);
  });

  it("returns a normalised property snapshot", async () => {
    fetchMock.mockResolvedValue(json(terrace));
    const res = await app.request("/api/epc/certificate/0000-1111-2222-3333-4444", {}, ENV);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      sapCurrent: number;
      recommendations: unknown[];
      certificateNumber: string;
    };
    expect(body.sapCurrent).toBe(58);
    expect(body.certificateNumber).toBe("0000-1111-2222-3333-4444");
    expect(body.recommendations).toHaveLength(7);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://epc.test/api/certificate?certificate_number=0000-1111-2222-3333-4444",
    );
  });

  it("returns 422 for certificates without ratings", async () => {
    fetchMock.mockResolvedValue(json({ data: { postcode: "BS1 4DJ" } }));
    const res = await app.request("/api/epc/certificate/0000-1111-2222-3333-4444", {}, ENV);
    expect(res.status).toBe(422);
  });
});

describe("unknown routes", () => {
  it("returns JSON 404s", async () => {
    const res = await app.request("/api/nope", {}, ENV);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "not_found" } });
  });
});

describe("usage counts (ADR-013)", () => {
  /** A fake counter Durable Object that records what the Worker sends it. */
  function counterEnv(overrides: Partial<Env> = {}) {
    const added: string[][] = [];
    const days: string[] = [];
    const reads: string[] = [];
    const env: Env = {
      ...ENV,
      COUNTER: {
        idFromName: (name) => `id:${name}`,
        get: () => ({
          fetch: async (input, init) => {
            const url = new URL(input);
            if (url.pathname === "/add") {
              const body = JSON.parse(String(init?.body)) as { day: string; events: string[] };
              added.push(body.events);
              days.push(body.day);
              return new Response(null, { status: 204 });
            }
            reads.push(url.searchParams.get("since") ?? "");
            return Response.json([{ day: "2026-12-21", event: "plan", count: 3 }]);
          },
        }),
      },
      ...overrides,
    };
    return { env, added, days, reads };
  }

  /** An execution context whose waitUntil promises a test can await. */
  function executionContext() {
    const pending: Promise<unknown>[] = [];
    const ctx = {
      waitUntil: (promise: Promise<unknown>) => void pending.push(promise),
      passThroughOnException: () => undefined,
      props: {},
    };
    return { ctx, settled: () => Promise.all(pending) };
  }

  const beacon = (body: string, headers: Record<string, string> = {}) => ({
    method: "POST",
    body,
    headers: { "Content-Type": "text/plain;charset=UTF-8", ...headers },
  });

  it("counts searches, empty searches and plans, without the postcode or certificate", async () => {
    const { env, added, days } = counterEnv();
    const { ctx, settled } = executionContext();
    fetchMock.mockResolvedValueOnce(
      json({
        data: [
          {
            certificateNumber: "1111-1111-1111-1111-1111",
            addressLine1: "1 High Street",
            postTown: "Bristol",
            uprn: 1,
            registrationDate: "2024-01-01",
            currentEnergyEfficiencyBand: "D",
          },
        ],
      }),
    );
    await app.request("/api/epc/search?postcode=BS1%204DJ", {}, env, ctx);
    fetchMock.mockResolvedValueOnce(json({ data: [] }));
    await app.request("/api/epc/search?postcode=BS1%204DJ", {}, env, ctx);
    fetchMock.mockResolvedValueOnce(json(terrace));
    await app.request("/api/epc/certificate/0000-1111-2222-3333-4444", {}, env, ctx);
    await settled();

    expect(added).toEqual([["search"], ["search", "search:empty"], ["plan"]]);
    expect(days.every((day) => /^\d{4}-\d{2}-\d{2}$/.test(day))).toBe(true);
    const sent = JSON.stringify(added);
    expect(sent).not.toMatch(/BS1|4DJ|0000-1111/);
  });

  it("counts API errors by status", async () => {
    const { env, added } = counterEnv();
    const { ctx, settled } = executionContext();
    await app.request("/api/epc/search?postcode=nope", {}, env, ctx);
    await settled();
    expect(added).toEqual([["error:400"]]);
  });

  it("leaves out requests marked X-No-Count (the smoke test and the live sweep)", async () => {
    const { env, added } = counterEnv();
    const { ctx, settled } = executionContext();
    fetchMock.mockResolvedValue(json({ data: [] }));
    await app.request(
      "/api/epc/search?postcode=BS1%204DJ",
      { headers: { "X-No-Count": "1" } },
      env,
      ctx,
    );
    await app.request("/api/visit", beacon('{"page":"/"}', { "X-No-Count": "1" }), env, ctx);
    await settled();
    expect(added).toEqual([]);
  });

  it("never lets a failing counter break the response", async () => {
    const { env } = counterEnv({
      COUNTER: {
        idFromName: () => "id",
        get: () => ({ fetch: async () => Promise.reject(new Error("counter unavailable")) }),
      },
    });
    const { ctx, settled } = executionContext();
    fetchMock.mockResolvedValue(json({ data: [] }));
    const res = await app.request("/api/epc/search?postcode=BS1%204DJ", {}, env, ctx);
    await settled();
    expect(res.status).toBe(200);
    const logged = logSpy.mock.calls.map((call: unknown[]) => String(call[0])).join("\n");
    expect(logged).toContain('"msg":"count failed"');
  });

  it("counts a page view with a coarse source label", async () => {
    const { env, added } = counterEnv();
    const { ctx, settled } = executionContext();
    const res = await app.request(
      "/api/visit",
      beacon('{"page":"/plan/?example","from":"com.linkedin.android"}', {
        "Sec-Fetch-Site": "same-origin",
      }),
      env,
      ctx,
    );
    await settled();
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(added).toEqual([["view:/plan/?example", "from:linkedin"]]);
  });

  it.each([
    ["not json"],
    ['{"page":"/plan/?cert=0000-1111-2222-3333-4444"}'],
    ['{"page":"/","from":3}'],
    [`{"page":"/","from":"${"a".repeat(600)}"}`],
  ])("rejects the malformed beacon %s", async (body) => {
    const { env, added } = counterEnv();
    const { ctx, settled } = executionContext();
    const res = await app.request("/api/visit", beacon(body), env, ctx);
    await settled();
    expect(res.status).toBe(400);
    expect(added).toEqual([]);
  });

  it("ignores beacons sent from other sites", async () => {
    const { env, added } = counterEnv();
    const { ctx, settled } = executionContext();
    const res = await app.request(
      "/api/visit",
      beacon('{"page":"/"}', { "Sec-Fetch-Site": "cross-site" }),
      env,
      ctx,
    );
    await settled();
    expect(res.status).toBe(204);
    expect(added).toEqual([]);
  });

  it.each([
    ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", false],
    [
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0 Safari/537.36",
      false,
    ],
    ["Mozilla/5.0 (Linux; Android 11; moto g power) Chrome-Lighthouse", false],
    ["Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)", false],
    [
      "Mozilla/5.0 (Linux; Android 13; CUBOT KINGKONG 9) AppleWebKit/537.36 Chrome/131 Mobile",
      true,
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148",
      true,
    ],
  ])("counts page views from %j: %s", async (userAgent, counted) => {
    const { env, added } = counterEnv();
    const { ctx, settled } = executionContext();
    const res = await app.request(
      "/api/visit",
      beacon('{"page":"/"}', { "User-Agent": userAgent }),
      env,
      ctx,
    );
    await settled();
    expect(res.status).toBe(204);
    expect(added).toEqual(counted ? [["view:/"]] : []);
  });

  it("rate limits beacons under their own key, apart from lookups", async () => {
    const keys: string[] = [];
    const { env, added } = counterEnv({
      RATE_LIMITER: {
        limit: async ({ key }) => {
          keys.push(key);
          return { success: false };
        },
      },
    });
    const res = await app.request(
      "/api/visit",
      beacon('{"page":"/"}', { "CF-Connecting-IP": "203.0.113.9" }),
      env,
    );
    expect(res.status).toBe(429);
    expect(keys).toEqual(["visit:203.0.113.9"]);
    expect(added).toEqual([]);
  });

  it('counts answers to "Was this plan useful?" under their own rate limit', async () => {
    const keys: string[] = [];
    const { env, added } = counterEnv({
      RATE_LIMITER: {
        limit: async ({ key }) => {
          keys.push(key);
          return { success: true };
        },
      },
    });
    const { ctx, settled } = executionContext();
    const send = (body: string) =>
      app.request("/api/feedback", beacon(body, { "CF-Connecting-IP": "203.0.113.9" }), env, ctx);
    expect((await send('{"answer":"yes","plan":"property"}')).status).toBe(204);
    expect((await send('{"answer":"no","plan":"example"}')).status).toBe(204);
    expect((await send('{"answer":"yes","plan":"0000-1111-2222-3333-4444"}')).status).toBe(400);
    await settled();
    expect(added).toEqual([["useful:yes"], ["useful:no:example"]]);
    expect(new Set(keys)).toEqual(new Set(["feedback:203.0.113.9"]));
  });

  it("accepts beacons when no counter is bound (local builds)", async () => {
    const res = await app.request("/api/visit", beacon('{"page":"/"}'), ENV);
    expect(res.status).toBe(204);
  });

  it("hides the stats route unless a token is configured, and requires it", async () => {
    const { env } = counterEnv();
    expect((await app.request("/api/stats", {}, env)).status).toBe(404);

    const locked = { ...env, STATS_TOKEN: "s3cret-token" };
    expect((await app.request("/api/stats", {}, locked)).status).toBe(401);
    const wrong = { headers: { Authorization: "Bearer s3cret-tokem" } };
    expect((await app.request("/api/stats", wrong, locked)).status).toBe(401);
    const short = { headers: { Authorization: "Bearer s3cret" } };
    expect((await app.request("/api/stats", short, locked)).status).toBe(401);
  });

  it("returns the counts since the first day asked for", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T10:00:00Z"));
    try {
      const { env, reads } = counterEnv({ STATS_TOKEN: "s3cret-token" });
      const auth = { headers: { Authorization: "Bearer s3cret-token" } };
      const res = await app.request("/api/stats?days=7", auth, env);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        since: "2026-12-15",
        rows: [{ day: "2026-12-21", event: "plan", count: 3 }],
      });
      await app.request("/api/stats?days=0", auth, env);
      await app.request("/api/stats?days=lots", auth, env);
      await app.request("/api/stats", auth, env);
      expect(reads).toEqual(["2026-12-15", "2026-12-21", "2026-11-22", "2026-11-22"]);
    } finally {
      vi.useRealTimers();
    }
  });
});
