# Deployment

Path to C runs on **Cloudflare Workers (free plan)**: one Worker serves `/api/*`, and every other path is a static asset. The live site is <https://path-to-c.path-to-c-web.workers.dev>.

## One-time setup (done on 2026-12-20)

1. **Cloudflare login**, scoped to deploy-only permissions with no billing access:
```powershell
. .\scripts\env.ps1; cd web; npx wrangler login --scopes account:read user:read workers:write workers_scripts:write workers_routes:write workers_tail:read
```
   The OAuth token is stored in the project's `.cache/xdg` folder (git-ignored), not in your user profile.
2. **EPC API token as a Worker secret.** It comes from the git-ignored `.secrets/epc_api_token.txt` and is never printed:
```powershell
(Get-Content -Raw ..\.secrets\epc_api_token.txt).Trim() | npx wrangler secret put EPC_API_TOKEN
```

## Deploy

```powershell
. .\scripts\env.ps1; cd web; npm run check; npm run deploy
```

`npm run deploy` builds the site with Vite and runs `wrangler deploy`. Then check the live site:

```powershell
node scripts/smoke.mjs https://path-to-c.path-to-c-web.workers.dev
```

The smoke test checks:
- the home page and its security headers;
- every static page and the 404 page;
- `/api/health` reports EPC lookup as configured;
- a real postcode search;
- a real certificate fetch;
- input validation.

For a wider check, `web/scripts/live-sweep.ts` runs about 30 postcodes across England and Wales through the live API and the production planner. It checks every number a visitor would see, and prints totals only, never addresses. Its run on 20 December 2026 covered 44 certificates with 0 problems. Bundle it and run it as described in its header comment.

## Share pages (GitHub Pages)

LinkedIn's crawler can't connect to `*.workers.dev`. So `scripts/publish-share-pages.ps1` builds small share pages and pushes them to the `gh-pages` branch, which GitHub Pages serves at <https://fahmi-alshahabi.github.io/path-to-c/>.
- Each page copies a real page's title, description and preview image.
- It is `noindex`, and forwards visitors straight to the live site.
- The preview images are copied alongside.

Re-run the script after changing titles, descriptions, preview images or guides:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\publish-share-pages.ps1
```

## Rolling back

Cloudflare keeps every version. In the dashboard, go to Workers & Pages → path-to-c → Deployments, then **Rollback** on the previous version. Or from the command line:

```powershell
npx wrangler rollback
```

## Free-plan limits

| Limit | Free plan | Path to C's use |
|---|---|---|
| Worker requests | 100,000 / day | Only `/api/*` counts; static pages are free and unlimited |
| CPU per request | 10 ms | ~1 ms (I/O-bound proxy) |
| Static assets | 20,000 files | 15 files |
| Rate limiting binding | Included | 30 lookups per IP per minute |

If traffic ever approaches 100k API calls a day, that's a success problem. First add a custom domain so the Cache API works, which cuts upstream calls by an estimated 80% or more. Then consider the paid plan.

## CI

`.github/workflows/ci.yml` runs on every push and pull request:

- **web:** type checks, Biome, Vitest with coverage, build, Playwright (desktop and mobile) and axe;
- **pipeline:** Ruff, the formatter check, strict mypy and pytest.

Deploys are deliberately manual: the Cloudflare login lives only on the owner's machine, and nothing deploys automatically.

## Custom domain (optional, costs money)

A domain costs about £10 a year, so it was left out under the zero-budget rule. If you buy one:
1. add it to Cloudflare;
2. add a `routes` entry in `wrangler.jsonc`;
3. redeploy.

The Cache API then starts working, and the site looks more trustworthy.
