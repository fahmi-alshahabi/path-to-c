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
- 🔄 Docs skeleton (README, ARCHITECTURE, DECISIONS)

### Phase 1: planner core and web app (works without EPC data access)
- ⏳ TypeScript core: bands, rules (cap, PVA, exemptions, dates), measure catalogue, cost model
- ⏳ Optimiser: cheapest subset reaching SAP ≥ 69 with probability, exclusions and cap logic
- ⏳ Manual-entry mode (no API needed), using prior uplift tables
- ⏳ Worker API: `/api/epc/search`, `/api/epc/certificate/:id` with caching, validation and errors
- ⏳ UI: home, planner, plan result, printable report, guides, privacy, terms
- ⏳ Tests: Vitest unit tests, worker tests, Playwright E2E with axe accessibility checks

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

## Owner actions pending 🧑

1. Create a GOV.UK One Login account, then get an EPC API token at <https://get-energy-performance-data.communities.gov.uk/>. Save it to `.secrets/epc_api_token.txt`.
2. Authenticate the GitHub CLI so the private repo can be created.
3. Create a free Cloudflare account and an API token (for deployment).

## Session log

- **2026-12-20, session 1:** researched 12 ideas and chose Path to C. Extracted the rules. Set up tools and venv. Wrote the evaluation, regulations and status docs.
