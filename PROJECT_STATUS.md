# PROJECT_STATUS — Path to C

> Living handover file. Read this first when resuming. Update it at every milestone.
> Last updated: 2026-12-20 (session 1)

## One-line summary

**Path to C** is a free, independent web app that shows a landlord in England or Wales the cheapest realistic set of upgrades to get their rental to EPC band C on today's rating. That's the route that "locks in" compliance if achieved **by 30 September 2029**. Each plan shows cost ranges, the probability of success, cost-cap and exemption logic, and the grants worth checking.

Why this idea: see [docs/IDEA_EVALUATION.md](docs/IDEA_EVALUATION.md). Rules implemented: see [docs/REGULATIONS.md](docs/REGULATIONS.md).

## Owner decisions on record (2026-12-20)

- Revenue and CV value weighted equally. Any income counts as success, even £10.
- Owner is on a UK Graduate visa and may be self-employed.
- Zero budget. Card verification for free tiers is OK; spending isn't.
- Use the owner's real name. **No `Co-Authored-By: Claude` trailers in commits.** Disclose AI assistance in the README instead.
- GitHub account: `fahmi-alshahabi`. Commits use `158568917+fahmi-alshahabi@users.noreply.github.com`, set repo-locally.
- Standing approvals:
  - portable tool downloads into the project folder
  - PyPI and npm installs
  - a private GitHub repo, made public once polished
  - public deploys on free accounts the owner logs into
- Still ask before: posting as the owner, accepting terms, anything involving money.
- No Arabic-language focus. The owner's friends can test.

## Environment

- Windows 11; Python 3.11.9 (system) with a project venv in `.venv/`.
- Portable Node.js v26.15.1 in `tools/node/` and GitHub CLI 2.108.0 in `tools/gh/`. Both are checksum-verified by `scripts/setup-tools.ps1`.
- Run `. .\scripts\env.ps1` in any terminal to put the tools on PATH. It keeps all caches and logins inside the project folder and loads secrets from `.secrets/*.txt` (git-ignored).
- No Docker or WSL. Containers, if ever needed, are built in GitHub Actions.

## Architecture (target v1)

```
OFFLINE (Python, pipeline/)                         ONLINE (TypeScript, web/)
EPC bulk JSON ──► normalise ──► step table ──►      Browser ── planner core (rules, costs, uplift model, optimiser)
(GOV.UK, OGL)     (per-measure SAP uplifts)            │            runs client-side, uses model JSON
                  ──► train + evaluate models          ▼
                  ──► export model JSON ───────►  Cloudflare Worker (Hono): /api/epc/* proxy to GOV.UK EPC API
                                                     + static assets (Vite multi-page build)
```

Key design choices are recorded as ADRs in [docs/DECISIONS.md](docs/DECISIONS.md).

## Roadmap and status

Legend: ✅ done · 🔄 in progress · ⏳ next · ⬜ later · 🧑 needs owner

### Phase 0: decide and set up
- ✅ Research and idea evaluation (12 ideas), decision recorded
- ✅ Regulations extracted from the January 2026 government response
- ✅ Project folder, git (repo-local identity), portable Node and gh, Python venv
- ✅ Docs: README, ARCHITECTURE, DECISIONS (10 ADRs), REGULATIONS, LICENSE (MIT)

### Phase 1: planner core and web app (works without EPC data access)
- ✅ TypeScript core: bands, rules (cap, PVA, exemptions, dates), measure catalogue (RdSAP codes 1–70), cost parsing
- ✅ Optimiser: exhaustive subset search with probability, exclusive groups, cap and BUS logic (property-tested against brute force)
- ✅ Worker API: `/api/health`, `/api/epc/search`, `/api/epc/certificate/:n` with validation, rate limiting, error mapping, privacy-safe logs
- ✅ UI: home search, Preact planner (URL state, quotes, done/ruled-out, settings, print), rules, methodology, privacy, terms, data licence, 404
- ✅ 141 Vitest tests passing; `tsc` clean (client and worker); Biome clean apart from 3 CSS-ordering warnings
- ✅ Verified in a browser via `scripts/dev.ps1` (Wrangler on 127.0.0.1:8787): example plan, re-planning, search error path, no console errors
- ⏳ Playwright E2E with axe accessibility checks (CI already expects `npx playwright test`; add `web/playwright.config.ts` and `web/e2e/`)
- ⬜ Manual-entry mode (no EPC), once trained priors exist

### Phase 2: data and models (needs EPC API token 🧑)
- ⏳ Normaliser for certificate JSON → property features + improvement steps (fixture-tested)
- ⬜ Bulk download (domestic JSON), build step table (DuckDB/Parquet)
- ⬜ Uplift models: baselines vs LightGBM quantile; held-out evaluation; calibration
- ⬜ Assessor-variability study from repeat EPCs (sets the safety margin)
- ⬜ Export model artefacts to `web/public/model/`; data insights for content pages

### Phase 3: launch
- ⬜ GitHub repo (private) 🧑 `gh auth login`; CI workflows
- ⬜ Cloudflare account 🧑 + API token; deploy; Web Analytics
- ⬜ Screenshots, README polish, make repo public
- ⬜ Paid report (Lemon Squeezy or Stripe 🧑) once usage is proven
- ⬜ Distribution kit: launch posts for LinkedIn and Reddit, SEO guide pages

### Phase 4: handover
- ⬜ WALKTHROUGH.md (learning path), INTERVIEW_GUIDE.md, CV bullets, GROWTH.md, MAINTENANCE.md

## Owner actions pending 🧑 (requested 2026-12-20)

1. **EPC API token.** Sign in with GOV.UK One Login at <https://get-energy-performance-data.communities.gov.uk/>. Copy the bearer token from "My account" and save it to `.secrets/epc_api_token.txt`.
2. **GitHub CLI login**, run with `scripts/env.ps1` loaded: `gh auth login --hostname github.com --git-protocol https --web --scopes workflow --insecure-storage`. The token is stored in git-ignored `.secrets/gh/`.
3. **Cloudflare.** Sign up for free at <https://dash.cloudflare.com/sign-up>, then run `npx wrangler login` in `web/` with `scripts/env.ps1` loaded. Pick a workers.dev subdomain if asked.

## Next steps (in order)

1. When the GitHub login exists:
   - create a private repo `path-to-c`;
   - set the repo-local credential helper: `git config credential.https://github.com.helper "!'<root>/tools/gh/bin/gh.exe' auth git-credential"`;
   - push, and check CI is green.
2. Before the first push: add the Playwright E2E and axe tests, and the pipeline package tests that CI expects.
3. When the Cloudflare login exists: run `wrangler secret put EPC_API_TOKEN`, `npm run deploy`, then smoke-test the live search.
4. With the EPC token: build `pipeline/`:
   - fetch sample certificates;
   - build the step table from bulk data;
   - run the repeat-EPC study (calibrate σ);
   - train and evaluate the uplift models;
   - export artefacts;
   - write data-insight content pages.
5. Launch kit: screenshots, README polish, LinkedIn and Reddit drafts for the owner, SEO pages, then make the repo public.
6. Handover docs: WALKTHROUGH, INTERVIEW_GUIDE, GROWTH, MAINTENANCE, CV bullets.

## Gotchas learned

- Windows PowerShell 5.1 `Get-Content` without `-Encoding UTF8` corrupts `£` and en dashes. Always read and write UTF-8 explicitly. `web/tests/content.test.ts` guards against this.
- After a rebuild, the browser may hold a cached 404 for a hashed asset. Use `fetch(url, {cache: 'reload'})` or a fresh tab.
- The preview tool reads `C:\claudes_project\.claude\launch.json`, which points at `scripts/dev.ps1`.

## Session log

- **2026-12-20, session 1:**
  - Researched 12 ideas and chose Path to C.
  - Extracted the rules and set up tools and the venv.
  - Built and tested the planner core, API worker and full UI (141 tests).
  - Wrote the README, architecture, ADR and regulations docs.
  - Made 4 commits on `main`, not yet pushed.
