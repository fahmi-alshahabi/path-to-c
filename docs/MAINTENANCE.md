# Maintenance

Path to C is built to need very little attention. Expect about **1 hour a month**, plus your weekly posting if you're growing it (see [GROWTH.md](GROWTH.md)).

## Monthly (about 30 minutes)

| Task | How |
|---|---|
| Check the rules haven't changed | Search GOV.UK for "minimum energy efficiency standard private rented" and "MEES regulations 2030". If the regulations have been laid or changed, update `docs/REGULATIONS.md`, then `web/src/core/rules.ts` and its tests (including the `lastChecked` date), the rules page, and the wording in `web/scripts/gas-guide.ts` (then run `build-guides`). |
| Merge dependency updates | Dependabot opens pull requests. Merge them when CI is green. |
| Check external links | GOV.UK pages get renamed and redirected. Open the links on the rules page, the methodology page, the plan's "Next steps" and a real plan's "Check it on GOV.UK" (`web/src/client/plan/App.tsx`), and update any that redirect or fail. All returned 200 on 21 December 2026. |
| Glance at usage | From the project root, run `. .\scripts\env.ps1`, then `cd web` and `npm run stats -- 31` for daily page views, searches, plans, errors and where visitors came from (ADR-013). Cloudflare dashboard → Workers & Pages → path-to-c → Metrics shows requests, errors and CPU; Observability keeps individual log lines for 3 days. |
| Check search | Google Search Console → Performance shows queries and clicks; Pages shows indexing problems. Keep the `google-site-verification` meta tag in `web/index.html`, since removing it un-verifies the site. If you add a custom domain, add it as a new property. |
| Answer issues | GitHub Issues is the public contact route on the privacy page. |
| Check tips (once Ko-fi is live) | Ko-fi dashboard. Confirm "Get all of Ko-fi" is still off under Settings → Payment, so one-off tips stay at a 0% Ko-fi fee. If the page address ever changes, update `SUPPORT_URL` in `web/src/site-config.ts` and `.github/FUNDING.yml`, then redeploy. |

## Quarterly (about 1 hour)

| Task | How |
|---|---|
| Refresh the data study | `pathtoc sample 2026 --megabytes 400`, then `pathtoc build 2026`, `pathtoc study` and `pathtoc pairs`. Then re-run the simulations, the backtest, `build-guides` and `build-areas` (commands at the end of `docs/DATA_REPORT.md`), and `node scripts/og-images.mjs` and `node scripts/post-images.mjs` so link previews and post images show the new numbers. If the example plan changed, update the sample plan on the home page (a test tells you). Review the diffs of `uplift-slopes.json`, `evidence.json`, `web/guides/` and `web/insights/areas/` before committing, because they change what the site says. If a local paper has quoted a figure, check whether it moved. |
| Re-check the out-of-order correction | In `data/study/backtest.json`, compare `bySlopeFactor` for `outOfOrderHeating`. If the mean error at the current factor (0.25) has drifted far from 0 and the group has grown well beyond 28 homes, revisit ADR-011. |
| Change a drawing or the brand | Edit `web/scripts/illustrations.mjs` or `web/scripts/brand.mjs`, run `node scripts/illustrations.mjs`, `og-images.mjs`, `post-images.mjs` and `screenshots.mjs` from `web/`, deploy, then run `scripts/publish-share-pages.ps1` so LinkedIn previews match. |
| Re-run the smoke test | `node web/scripts/smoke.mjs https://path-to-c.path-to-c-web.workers.dev`. After a deploy, wait about 20 seconds first, so every location has the new version. |
| Re-run Lighthouse | With the environment loaded, point `CHROME_PATH` at Playwright's Chromium (`.cache\ms-playwright\chromium-*\chrome-win64\chrome.exe`) and `TEMP`/`TMP` at `.cache\tmp`, then run `npx lighthouse <url> --chrome-flags="--headless=new" --only-categories=performance,accessibility,best-practices,seo`. On 21 December 2026 the content pages scored 100 in all four on mobile. The plan page is `noindex` on purpose, so its SEO score is lower. |

## When the EPC token changes or leaks

1. Regenerate it on the "Get energy performance of buildings data" site under "My account".
2. Save it in `.secrets/epc_api_token.txt`.
3. Push it to Cloudflare: `(Get-Content -Raw ..\.secrets\epc_api_token.txt).Trim() | npx wrangler secret put EPC_API_TOKEN`.
4. Run the smoke test.

> The token was pasted into a chat during setup. Regenerating it once is a sensible precaution.

## When the stats token changes or leaks

The stats token only reads the daily counts, but keep it private anyway.

1. Make a new random value and save it in `.secrets/stats_token.txt`.
2. Push it to Cloudflare from `web/`: `(Get-Content -Raw ..\.secrets\stats_token.txt).Trim() | npx wrangler secret put STATS_TOKEN`.
3. Check with `npm run stats`.

## If something breaks

| Symptom | Likely cause | Fix |
|---|---|---|
| Search says "isn't switched on yet" | The Worker secret is missing | Re-run `wrangler secret put EPC_API_TOKEN` |
| Search says "temporarily unavailable" (`upstream_auth`) | The token expired or was revoked | Regenerate it and update the secret |
| Search says "busy" (`upstream_busy`) | The register is rate-limiting | It clears by itself. Our own limit is 30 lookups per IP per minute. |
| The register changed its JSON shape | Schema change | Add a fixture to `web/tests/fixtures`, adjust `core/epc.ts`, and mirror the change in `pipeline/src/pathtoc/epc.py`. The contract tests keep the two in step. Then bump `CACHE_SCHEMA` (below). |
| A fix to addresses or certificate parsing doesn't show | The Worker caches *processed* responses (24 hours for searches, 7 days for certificates) where a cache exists, such as on a custom domain or under `wrangler dev` | Bump `CACHE_SCHEMA` in `web/src/worker/index.ts` whenever that processing changes. Browsers also keep search results for up to 24 hours. |
| A bad deploy | — | `npx wrangler rollback` |
| `npm run stats` says 401 | The token in `.secrets/stats_token.txt` doesn't match the Worker secret | Push it again (see above). A 404 means the secret isn't set at all. |

## Costs

£0. Nothing is on a trial or a card. The Cloudflare login was granted without billing access, so tooling can't change the plan.
