import { type Context, Hono } from "hono";
import { routePath } from "hono/route";
import { CertificateParseError, normaliseCertificate } from "../core/epc";
import { isCertificateNumber, normalisePostcode, outwardCode } from "../core/postcode";
import type { Env } from "./env";
import { fetchCertificate, searchByPostcode, UpstreamError } from "./epcClient";
import { apiEvents, feedbackEvents, utcDay, visitEvents } from "./usage";

export { UsageCounter } from "./counter";

/**
 * Path to C API worker. Only /api/* reaches this code (wrangler `run_worker_first`);
 * every other path is served straight from static assets.
 */

type Variables = { requestId: string; logFields: Record<string, unknown> };
type AppEnv = { Bindings: Env; Variables: Variables };

const SEARCH_TTL_SECONDS = 24 * 60 * 60;
const CERTIFICATE_TTL_SECONDS = 7 * 24 * 60 * 60;
/**
 * Cached bodies are processed (formatted addresses, normalised certificates), so bump this
 * whenever that processing changes, or old output is served until the TTL runs out.
 */
const CACHE_SCHEMA = 2;

/** Cache API helper. It is a no-op where the runtime has no default cache (tests, workers.dev). */
async function cached(
  key: string,
  ttlSeconds: number,
  produce: () => Promise<unknown>,
): Promise<{ body: unknown; hit: boolean }> {
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const request = new Request(`https://cache.pathtoc.internal/v${CACHE_SCHEMA}/${key}`);
  if (cache) {
    const hit = await cache.match(request);
    if (hit) return { body: await hit.json(), hit: true };
  }
  const body = await produce();
  if (cache) {
    await cache.put(
      request,
      new Response(JSON.stringify(body), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": `public, max-age=${ttlSeconds}`,
        },
      }),
    );
  }
  return { body, hit: false };
}

function errorBody(code: string, message: string) {
  return { error: { code, message } };
}

/** All counts live in one Durable Object; the traffic is far below its limits. */
const COUNTER_NAME = "global";
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_BEACON_BYTES = 512;
/**
 * Crawlers and automated browsers (Lighthouse, headless test runs) that execute page scripts.
 * Their page views aren't counted. "bot/" rather than "bot" spares phones like the Cubot.
 */
const AUTOMATED = /bot\/|bot-|\bbot\b|crawler|spider|headless|lighthouse/i;

/**
 * Adds one to each event's count for today, after the response is sent (ADR-013). A failure
 * is logged and never reaches the visitor. Requests marked `X-No-Count` (the smoke test and
 * the live sweep) aren't counted.
 */
function count(c: Context<AppEnv>, events: string[]): void {
  const counter = c.env.COUNTER;
  if (!counter || events.length === 0 || c.req.header("X-No-Count")) return;
  const work = counter
    .get(counter.idFromName(COUNTER_NAME))
    .fetch("https://counter/add", {
      method: "POST",
      body: JSON.stringify({ day: utcDay(), events }),
    })
    .then((res) => {
      if (!res.ok) throw new Error(`counter returned ${res.status}`);
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.log(JSON.stringify({ level: "warn", msg: "count failed", error: message }));
    });
  try {
    c.executionCtx.waitUntil(work);
  } catch {
    // No execution context (unit tests): the promise still settles on its own.
  }
}

/** Compares secrets in constant time, so response timing doesn't reveal a partial match. */
function sameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let difference = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) difference |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return difference === 0;
}

export const app = new Hono<AppEnv>();

app.use("*", async (c, next) => {
  const started = Date.now();
  const requestId = crypto.randomUUID();
  c.set("requestId", requestId);
  c.set("logFields", {});
  await next();
  c.header("X-Request-Id", requestId);
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  if (!c.res.headers.get("Cache-Control")) c.header("Cache-Control", "no-store");
  const route = routePath(c, -1);
  const logFields = c.get("logFields");
  console.log(
    JSON.stringify({
      level: c.res.status >= 500 ? "error" : "info",
      msg: "request",
      requestId,
      method: c.req.method,
      route,
      status: c.res.status,
      durationMs: Date.now() - started,
      ...logFields,
    }),
  );
  const results = typeof logFields.results === "number" ? logFields.results : undefined;
  count(c, apiEvents(route, c.res.status, results));
});

app.use("/api/epc/*", async (c, next) => {
  const limiter = c.env.RATE_LIMITER;
  if (limiter) {
    const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
    const { success } = await limiter.limit({ key: ip });
    if (!success) {
      return c.json(errorBody("rate_limited", "Too many lookups. Please wait a minute."), 429, {
        "Retry-After": "60",
      });
    }
  }
  await next();
});

/**
 * Registers a beacon route: a small JSON body from this site's own pages, turned into event
 * names and counted. It always answers without a body.
 */
function beaconRoute(
  name: "visit" | "feedback",
  toEvents: (payload: unknown) => string[] | null,
): void {
  app.post(`/api/${name}`, async (c) => {
    // Browsers mark requests sent from other sites; only this site's own pages are counted.
    const fetchSite = c.req.header("Sec-Fetch-Site");
    if (fetchSite && fetchSite !== "same-origin") return c.body(null, 204);
    if (AUTOMATED.test(c.req.header("User-Agent") ?? "")) return c.body(null, 204);
    const limiter = c.env.RATE_LIMITER;
    if (limiter) {
      const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
      if (!(await limiter.limit({ key: `${name}:${ip}` })).success) return c.body(null, 429);
    }
    const text = await c.req.text();
    let events: string[] | null = null;
    if (text.length <= MAX_BEACON_BYTES) {
      try {
        events = toEvents(JSON.parse(text));
      } catch {
        events = null;
      }
    }
    if (!events) return c.body(null, 400);
    count(c, events);
    return c.body(null, 204);
  });
}

/** Page views (src/client/visit.ts): a page key and the referring site's host. */
beaconRoute("visit", visitEvents);
/** Answers to "Was this plan useful?" (src/client/plan/Feedback.tsx). */
beaconRoute("feedback", feedbackEvents);

/** Usage counts for the owner (scripts/stats.mjs). Hidden unless STATS_TOKEN is set. */
app.get("/api/stats", async (c) => {
  const { STATS_TOKEN: token, COUNTER: counter } = c.env;
  if (!token || !counter) return c.json(errorBody("not_found", "No such API route."), 404);
  if (!sameSecret(c.req.header("Authorization") ?? "", `Bearer ${token}`)) {
    return c.json(errorBody("unauthorised", "A valid stats token is required."), 401);
  }
  const requested = Math.trunc(Number(c.req.query("days") ?? "30"));
  const days = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), 400) : 30;
  const since = utcDay(Date.now() - (days - 1) * DAY_MS);
  const res = await counter
    .get(counter.idFromName(COUNTER_NAME))
    .fetch(`https://counter/read?since=${since}`);
  if (!res.ok) throw new Error(`counter returned ${res.status}`);
  return c.json({ since, rows: await res.json() });
});

app.get("/api/health", (c) =>
  c.json({
    status: "ok",
    version: c.env.APP_VERSION ?? "dev",
    epcLookup: c.env.EPC_API_TOKEN ? "configured" : "not-configured",
  }),
);

app.get("/api/epc/search", async (c) => {
  const postcode = normalisePostcode(c.req.query("postcode") ?? "");
  if (!postcode) {
    return c.json(errorBody("invalid_postcode", "Enter a full UK postcode, like BS1 4DJ."), 400);
  }
  c.get("logFields").outward = outwardCode(postcode);
  const { body, hit } = await cached(
    `search/${postcode.replace(" ", "")}`,
    SEARCH_TTL_SECONDS,
    async () => ({ postcode, results: await searchByPostcode(c.env, postcode) }),
  );
  c.get("logFields").cache = hit ? "hit" : "miss";
  c.get("logFields").results = (body as { results: unknown[] }).results.length;
  return c.json(body, 200, { "Cache-Control": `public, max-age=${SEARCH_TTL_SECONDS}` });
});

app.get("/api/epc/certificate/:number", async (c) => {
  const number = c.req.param("number");
  if (!isCertificateNumber(number)) {
    return c.json(
      errorBody("invalid_certificate", "Certificate numbers look like 1234-5678-9012-3456-7890."),
      400,
    );
  }
  const { body, hit } = await cached(`certificate/${number}`, CERTIFICATE_TTL_SECONDS, async () =>
    normaliseCertificate(await fetchCertificate(c.env, number), number),
  );
  c.get("logFields").cache = hit ? "hit" : "miss";
  return c.json(body, 200, { "Cache-Control": `public, max-age=${CERTIFICATE_TTL_SECONDS}` });
});

app.notFound((c) => c.json(errorBody("not_found", "No such API route."), 404));

app.onError((error, c) => {
  if (error instanceof UpstreamError) {
    c.get("logFields").upstreamStatus = error.upstreamStatus;
    c.get("logFields").errorCode = error.code;
    return c.json(errorBody(error.code, error.message), error.status as 400);
  }
  if (error instanceof CertificateParseError) {
    c.get("logFields").errorCode = "certificate_unreadable";
    return c.json(
      errorBody("certificate_unreadable", "We could not read this certificate's ratings."),
      422,
    );
  }
  c.get("logFields").errorCode = "internal";
  c.get("logFields").error = error instanceof Error ? error.message : String(error);
  return c.json(errorBody("internal", "Something went wrong on our side."), 500);
});

export default app;
