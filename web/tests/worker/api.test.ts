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
