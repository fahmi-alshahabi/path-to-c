# PROJECT_STATUS: Path to C

> Living handover file. Read this first when resuming, and update it at every milestone.
> Last updated: 2026-12-20 (end of session 1)

## One-line summary

**Path to C** is a free, independent web app, **live at <https://path-to-c.path-to-c-web.workers.dev>**. It shows a landlord in England or Wales the cheapest realistic set of upgrades to reach EPC band C on today's rating, which locks in compliance if achieved **by 30 September 2029**. Each plan shows costs, its probability, and how the cap and exemptions apply. Repo: <https://github.com/fahmi-alshahabi/path-to-c>.

Why this idea: [docs/IDEA_EVALUATION.md](docs/IDEA_EVALUATION.md). Rules: [docs/REGULATIONS.md](docs/REGULATIONS.md).

## Owner decisions on record (2026-12-20)

- Revenue and CV value weighted equally. Any income counts as success, even £10.
- The owner is on a UK Graduate visa and may be self-employed.
- Zero budget. Card verification for free tiers is OK; spending isn't.
- The owner's real name is used. **No `Co-Authored-By: Claude` trailers.** AI assistance is disclosed in the README.
- Standing approvals: tool downloads into the project, PyPI/npm installs, the GitHub repo (private, then public once polished), and public deploys.
- Still ask before posting as the owner, accepting terms, or anything involving money.
- The owner authorised Claude to use their signed-in Chrome for the Cloudflare and GitHub CLI logins.

## Current state

| Area | Status |
|---|---|
| Live site (Cloudflare Workers, free plan) | ✅ Deployed; smoke test 6/6 |
| Live EPC lookup | ✅ Token stored as a Worker secret |
| GitHub repo, CI (web and pipeline jobs), Dependabot | ✅ |
| Tests | ✅ 162 Vitest, 34 Playwright (desktop and mobile, axe WCAG 2.1 AA), 24 pytest |
| Data study (1.1M certificates) | ✅ docs/DATA_REPORT.md, /insights/ page |
| Docs | ✅ README, ARCHITECTURE, DECISIONS, REGULATIONS, DATA_REPORT, DEPLOYMENT, MAINTENANCE, GROWTH, INTERVIEW_GUIDE, WALKTHROUGH, CV |
| CI on final commit | ✅ Both jobs green (52ebe9e) |
| Public repo | ⏳ Still private. Making it public needs the owner's go-ahead in the app. Then run: `gh repo edit fahmi-alshahabi/path-to-c --visibility public --accept-visibility-change-consequences` |

## Environment

- Windows 11; Python 3.11.9 venv in `.venv/`.
- Portable Node.js v26.15.1 in `tools/node`, and GitHub CLI 2.108.0 in `tools/gh`, logged in as fahmi-alshahabi. The token is in `.secrets/gh`.
- Run `. .\scripts\env.ps1` in any terminal. It puts the tools on PATH, keeps caches and logins in the project, and loads secrets.
- Wrangler's OAuth login is stored in `.cache/xdg`, with deploy-only scopes and no billing access.
- The preview tool reads `C:\claudes_project\.claude\launch.json`, which runs `scripts/dev.ps1` (local site plus Worker on port 8787).
- Data lives in `data/` (git-ignored except the small aggregates in `data/study`):
  - raw slices: 800 MB;
  - Parquet: about 70 MB.

## Remaining work (prioritised)

1. **Owner:** post the launch drafts in [docs/GROWTH.md](docs/GROWTH.md): LinkedIn, then r/uklandlords.
2. **Owner:** do the two guided changes in [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md), so the CV claims include hands-on work.
3. **Owner, optional:** regenerate the EPC API token, because it was pasted in chat. Update `.secrets/epc_api_token.txt` and run `wrangler secret put EPC_API_TOKEN`.
4. **Paid landlord report (£9).** Build once usage shows 100 or more plans a week. Needs a Lemon Squeezy or Polar account 🧑.
5. Use the measured diminishing-returns slopes to shift out-of-sequence uplifts (see DATA_REPORT §3).
6. Property-type SEO guides built from the study ("Getting a 1930s semi to C", etc.).
7. **Optional:** a custom domain (about £10 a year, outside the zero budget). It enables the Cache API and adds trust.
8. When reformed EPCs (Home Energy Model metrics) appear, model Route 2.

## Gotchas learned

- **Encoding.** Windows PowerShell 5.1 reads and writes non-UTF-8 by default, and `>` adds a BOM. Read and write UTF-8 explicitly. `tests/content.test.ts` guards the pages, and `bulk.py` reads JSON with `utf-8-sig`.
- **TLS.** PowerShell 5.1 can't complete TLS handshakes with workers.dev. Use `node web/scripts/smoke.mjs`.
- **JSON imports.** Native ESM needs `with { type: "json" }`. CI caught this.
- **Fonts.** Linux fonts are wider. The small-screen E2E test now forces a wide font.
- **Optimiser objective.** Maximising P(C) inside the cap rewarded uncertainty. The within-cap plan maximises expected rating instead (regression test included).
- **Repeat-EPC pairs.** These need identical *recommendations*, not just identical descriptions. About 58% of strict repeats are exact re-lodgements.
- **Live register shapes.** `typical_saving` is `{value, currency}`. RdSAP schema 20 means SAP 9.94, which is not the current methodology.

## Session log

- **2026-12-20, session 1:**
  - Researched 12 ideas and chose Path to C.
  - Built the core, Worker, UI and tests, then deployed with live EPC lookups.
  - Ran the bulk-data study of 1.1M certificates.
  - Wrote the full handover docs.
