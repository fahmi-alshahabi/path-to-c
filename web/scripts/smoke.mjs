#!/usr/bin/env node
/**
 * Post-deploy smoke test.
 *   node scripts/smoke.mjs https://path-to-c.path-to-c-web.workers.dev [POSTCODE]
 * Exits non-zero if any check fails. Prints no personal data beyond the test postcode's outward code.
 */
const base = (process.argv[2] ?? "http://127.0.0.1:8787").replace(/\/$/, "");
const postcode = process.argv[3] ?? "BS6 5BH";
const results = [];

async function check(name, fn) {
  const started = performance.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, ms: Math.round(performance.now() - started), detail });
  } catch (error) {
    results.push({
      name,
      ok: false,
      ms: Math.round(performance.now() - started),
      detail: String(error.message ?? error),
    });
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

let firstCertificate = null;

/** API calls from this script are left out of the usage counts (ADR-013). */
const api = (path, init = {}) =>
  fetch(`${base}${path}`, { ...init, headers: { ...init.headers, "X-No-Count": "1" } });

await check("home page + security headers", async () => {
  const res = await fetch(`${base}/`);
  assert(res.status === 200, `status ${res.status}`);
  const csp = res.headers.get("content-security-policy") ?? "";
  assert(csp.includes("default-src 'self'"), "missing CSP");
  assert(res.headers.get("x-frame-options") === "DENY", "missing X-Frame-Options");
  return `CSP ok, ${res.headers.get("content-type")}`;
});

await check("static pages", async () => {
  const paths = [
    "/plan/",
    "/rules/",
    "/insights/",
    "/insights/areas/",
    "/guides/",
    "/guides/terraced-house/",
    "/guides/flat/",
    "/guides/gas-boiler/",
    "/methodology/",
    "/about/",
    "/privacy/",
    "/terms/",
    "/data-licence/",
  ];
  for (const path of paths) {
    const res = await fetch(`${base}${path}`);
    assert(res.status === 200, `${path} → ${res.status}`);
  }
  const missing = await fetch(`${base}/definitely-not-a-page`);
  assert(missing.status === 404, `404 page returned ${missing.status}`);
  return `${paths.length} pages 200, unknown path 404`;
});

await check("sitemap", async () => {
  const res = await fetch(`${base}/sitemap.xml`);
  assert(res.status === 200, `sitemap.xml → ${res.status}`);
  const xml = await res.text();
  const urls = xml.match(/<loc>/g)?.length ?? 0;
  for (const guide of ["terraced-house", "gas-boiler"]) {
    assert(xml.includes(`/guides/${guide}/`), `sitemap is missing the ${guide} guide`);
  }
  assert(!xml.includes("/plan/"), "sitemap lists the noindex plan page");
  return `${urls} URLs`;
});

await check("api health", async () => {
  const body = await (await api("/api/health")).json();
  assert(body.status === "ok", "not ok");
  assert(body.epcLookup === "configured", `epcLookup=${body.epcLookup}`);
  return `version ${body.version}`;
});

await check("postcode search", async () => {
  const res = await api(`/api/epc/search?postcode=${encodeURIComponent(postcode)}`);
  assert(res.status === 200, `status ${res.status}`);
  const body = await res.json();
  assert(Array.isArray(body.results) && body.results.length > 0, "no results");
  firstCertificate = body.results[0].certificateNumber;
  return `${body.results.length} properties for ${postcode.split(" ")[0]}…`;
});

await check("certificate → snapshot", async () => {
  assert(firstCertificate, "no certificate from search");
  const res = await api(`/api/epc/certificate/${firstCertificate}`);
  assert(res.status === 200, `status ${res.status}`);
  const s = await res.json();
  assert(typeof s.sapCurrent === "number", "no rating");
  return `SAP ${s.sapCurrent} (${s.bandCurrent}), ${s.recommendations.length} recommendations`;
});

await check("validation", async () => {
  const bad = await api("/api/epc/search?postcode=nope");
  assert(bad.status === 400, `bad postcode → ${bad.status}`);
  const badCert = await api("/api/epc/certificate/123");
  assert(badCert.status === 400, `bad certificate → ${badCert.status}`);
  return "400s as expected";
});

await check("usage counter", async () => {
  const beacon = await api("/api/visit", {
    method: "POST",
    body: JSON.stringify({ page: "/", from: "" }),
  });
  assert(beacon.status === 204, `page-view beacon → ${beacon.status}`);
  const junk = await api("/api/visit", { method: "POST", body: "not json" });
  assert(junk.status === 400, `malformed beacon → ${junk.status}`);
  const feedback = await api("/api/feedback", {
    method: "POST",
    body: JSON.stringify({ answer: "yes", plan: "example" }),
  });
  assert(feedback.status === 204, `plan feedback → ${feedback.status}`);
  const stats = await api("/api/stats");
  assert(stats.status === 401, `stats without a token → ${stats.status}`);
  return "beacons 204, malformed 400, stats locked";
});

for (const r of results) {
  console.log(
    `${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(30)} ${String(r.ms).padStart(5)} ms  ${r.detail}`,
  );
}
const failed = results.filter((r) => !r.ok).length;
console.log(
  failed === 0
    ? `\nAll ${results.length} checks passed for ${base}`
    : `\n${failed} check(s) failed`,
);
process.exit(failed === 0 ? 0 : 1);
