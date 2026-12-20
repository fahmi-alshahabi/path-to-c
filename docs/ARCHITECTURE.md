# Architecture

## Goals that drive the design

1. **£0 running cost with no surprise bills.** This rules out anything that bills for egress or compute beyond a free tier.
2. **Correct, explainable plans.** Regulatory logic and optimisation must be testable and traceable to sources.
3. **Privacy by design.** The product should work without storing anything about the user.
4. **Minimal operations.** No servers, databases or cron jobs to babysit.

## Components

| Component | Location | Runs where | Responsibility |
|---|---|---|---|
| Domain core | `web/src/core/` | Browser and Worker | EPC normalisation, bands, rules, measure catalogue, costs, optimiser, plan assembly |
| API Worker | `web/src/worker/` | Cloudflare Workers | `/api/health`, `/api/epc/search`, `/api/epc/certificate/:number`: validation, rate limiting, upstream calls, error mapping, logging |
| Static site | `web/*.html`, `web/src/client/` | Cloudflare static assets plus the browser | Home search, planner UI (Preact), content pages |
| Data pipeline | `pipeline/` | Developer machine (offline) | Bounded bulk sampling (HTTP range requests + streaming inflate), Parquet tables, repeat-EPC study, measure uplifts, planner simulation |

### Request flow: postcode search

1. The browser validates the postcode (`core/postcode.ts`) and calls `GET /api/epc/search?postcode=BS1 4DJ`.
2. The Worker re-validates it, applies the per-IP rate limit (Workers Rate Limiting binding) and calls the EPC API's `/api/domestic/search` with the bearer token, which is a Worker secret.
3. The Worker keeps the latest certificate per property (by UPRN), sorts addresses naturally and returns minimal fields.
4. The response carries `Cache-Control: public, max-age=86400`. The Worker logs one structured JSON line with the outward code only ("BS1").

### Request flow: plan

1. `GET /api/epc/certificate/:number` returns a normalised `PropertySnapshot`, cacheable for 7 days.
2. The browser runs `buildPlan(snapshot, options)`. Options come from the URL: completed and excluded measures, quotes, property value, spend since October 2025, target probability and BUS.
3. `optimise()` enumerates subsets, `evaluatePlan()` computes cost, cap-counted cost, expected rating and P(C), and the UI renders the cheapest, safer and within-cap plans.

## Key algorithms

**Uplift per step.** Each recommendation's uplift is its printed rating minus the previous step's (or the current rating for step 1).

**Plan evaluation.** For a chosen set `S`:

- `μ = current + Σ uplift_i`
- `σ² = σ_assess² + Σ σ_i²`
  - `σ_i = 0.5` when every earlier certificate step is also in `S` (in sequence);
  - otherwise `σ_i = max(0.75, 0.2 × uplift_i)`.
- `P(C) = 1 − Φ((68.5 − μ)/σ)`.

**Search.** All 2ⁿ subsets are checked (n ≤ 20), with exclusive groups enforced. Selection:

- the cheapest plan meeting the confidence target;
- a safer plan meeting 95%;
- if no plan reaches C within the cap, the best plan within the cap (by P(C), then expected rating, then cost).

**Cap accounting.**

- `capCounted = Σ (cost − nonCapGrant) × capShare + fixed costs that count`.
- `capShare = 0` for fossil-fuel heating.
- `nonCapGrant` is the Boiler Upgrade Scheme grant, which is netted off the heat pump's cost but doesn't count towards the cap.
- The new EPC after the works is a fixed cost that counts towards the cap.

## Security

- **Secrets:** the EPC token is a Worker secret, never sent to the browser. Local secrets live in git-ignored `.secrets/` files.
- **Input validation:** postcodes and certificate numbers are checked against strict patterns on both client and server. Nothing user-supplied reaches the upstream URL unencoded.
- **Abuse:** a per-IP rate limit of 30 lookups per minute, an 8-second upstream timeout, and upstream errors mapped to safe messages.
- **Browser hardening:** a strict CSP (`default-src 'self'`, no inline script or style), `X-Frame-Options: DENY`, `nosniff`, HSTS and a Permissions-Policy. A test enforces "no inline styles or scripts" on every page.
- **Output encoding:** the DOM is built with `textContent` and Preact, with no `innerHTML` holding data.

## Privacy

- No accounts, cookies or third-party scripts.
- The server stores nothing per user. Plan inputs stay in the URL.
- Logs contain only route, status, latency, cache hit/miss and the outward postcode.

## Observability

- Structured JSON logs with a request ID, also returned as `X-Request-Id`, plus Workers Observability (enabled in `wrangler.jsonc`).
- `/api/health` reports the version and whether EPC lookup is configured.

## Performance

| Asset | Size (gzipped) |
|---|---|
| Planner JS (Preact, core and UI) | ~22 KB |
| CSS | ~4 KB |
| Home page JS | ~1.5 KB |

Hashed assets are cached immutably. The search for the largest realistic certificate (15 measures, about 32k subsets) takes well under 100 ms.

## Testing strategy

| Layer | Tool | What it proves |
|---|---|---|
| Domain | Vitest, fast-check | Rules, parsing and planning are correct, and the optimiser equals brute force on random inputs |
| API | Vitest with stubbed `fetch` | Validation, error mapping, rate limiting, caching headers, and no personal data in logs |
| Pages | Vitest over HTML | CSP compliance, encoding, metadata, shared layout |
| End to end | Playwright and axe (34 tests, desktop and mobile) | Search, plan and print flows, small screens, plus WCAG 2.1 AA checks on every page |
| Pipeline | pytest, Ruff, strict mypy | Python reads certificates exactly as the web app does (cross-language contract tests) |
