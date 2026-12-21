import { Hono } from "hono";
import { routePath } from "hono/route";
import { CertificateParseError, normaliseCertificate } from "../core/epc";
import { isCertificateNumber, normalisePostcode, outwardCode } from "../core/postcode";
import type { Env } from "./env";
import { fetchCertificate, searchByPostcode, UpstreamError } from "./epcClient";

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
  console.log(
    JSON.stringify({
      level: c.res.status >= 500 ? "error" : "info",
      msg: "request",
      requestId,
      method: c.req.method,
      route: routePath(c, -1),
      status: c.res.status,
      durationMs: Date.now() - started,
      ...c.get("logFields"),
    }),
  );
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
