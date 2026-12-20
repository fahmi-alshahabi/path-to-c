# Path to C

**The cheapest realistic route to EPC band C for a rental home in England or Wales.** Path to C is free and independent, with no sign-up.

From 1 October 2030, every private tenancy must meet a higher energy-efficiency standard. A home rated **C on today's EPC rating, on an EPC lodged by 30 September 2029,** counts as compliant until that EPC expires. Around half of the 5 million privately rented homes are below C, and the government expects landlords to spend about £5,400 per home on average.

Path to C reads a property's own EPC from the government register. It tests every combination of the measures the assessor recommended and shows the **cheapest plan that is likely to reach C**, with:

- **honest odds:** a probability, not a promise, because reassessments vary;
- **the cost cap:** the £10,000 cap, the lower cap for homes worth under £100,000, spend since October 2025, excluded fossil-fuel heating and the Boiler Upgrade Scheme;
- **exemptions:** high-cost, cost cap, solid wall insulation, consent and others;
- **a shareable link:** the URL holds every setting, nothing is stored server-side, and the plan prints to PDF.

| Your EPC, deadlines and the route on an EPC chart | The cheapest likely route to C |
|---|---|
| ![Plan overview](docs/images/plan-overview.jpg) | ![Cheapest route](docs/images/plan-cheapest-route.jpg) |

> Status: v0.1 runs locally with an example property. Live EPC lookup and public deployment are in progress; see [PROJECT_STATUS.md](PROJECT_STATUS.md).

---

## How it works

```
 Browser                                   Cloudflare (free plan)                  GOV.UK
┌────────────────────────────┐   /api/*   ┌──────────────────────────────┐  HTTPS  ┌──────────────────────┐
│ Static pages (Vite build)  │ ─────────► │ Worker (Hono, TypeScript)    │ ──────► │ EPC register API     │
│ Planner (Preact)           │ ◄───────── │ validate · rate-limit ·      │ ◄────── │ (bearer token,       │
│  └ core: rules, optimiser, │   JSON     │ normalise · cache headers    │         │  OGL + OS/RM notice) │
│    uncertainty, costs      │            └──────────────────────────────┘         └──────────────────────┘
└────────────────────────────┘
        ▲
        │ small JSON model artefacts (planned)
┌───────┴────────────────────┐
│ Python pipeline (offline)  │  bulk EPC data → step-level uplifts → models → evaluation → export
└────────────────────────────┘
```

1. **Normalise.** The Worker fetches a certificate and converts the register's schema-dependent JSON into a small, stable `PropertySnapshot`. Each recommendation's uplift comes from the cumulative ratings printed on the EPC.
2. **Plan.** The TypeScript core (`web/src/core`) runs in the browser:
   - it enumerates every subset of the recommendations (mutually exclusive heating and glazing options are respected);
   - it models the resulting rating as a normal distribution;
   - it picks the cheapest plan with P(rating ≥ 68.5) at or above the user's target (80% by default);
   - it also returns a safer (95%) plan, and the best plan within the cap when C costs more than the cap.
3. **Apply the rules.** `rules.ts` encodes the January 2026 government response: dates, the cap and the property value adjustment, what counts towards the cap, the exemptions, and the compliance status of the current EPC.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/DECISIONS.md](docs/DECISIONS.md) (architecture decision records) · [docs/REGULATIONS.md](docs/REGULATIONS.md) · [methodology page](web/methodology/index.html)

## Tech stack

| Area | Choice | Why |
|---|---|---|
| Hosting | Cloudflare Workers with static assets | £0 with hard limits (no surprise bills), served at the edge |
| API | Hono 5 on Workers, TypeScript | Express-like, tiny, runtime-agnostic, so it can be tested in Node |
| UI | Vite 8 multi-page build, Preact 11, hand-written CSS | About 22 KB of gzipped JavaScript for the planner and 4 KB of CSS; strict CSP |
| Core logic | Pure TypeScript (no DOM or Worker APIs) | One implementation, shared by browser and server, unit-tested |
| Data pipeline | Python 3.11, DuckDB, pandas, LightGBM (in progress) | Bulk EPC ingestion and modelling |
| Quality | Vitest, fast-check, Playwright and axe (in progress), Biome, `tsc`, Ruff, mypy | Correctness, accessibility, consistency |

## Run it locally (Windows, PowerShell)

Everything installs inside the project folder: portable Node.js and GitHub CLI, a Python virtual environment, and all caches. Nothing is installed system-wide.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-tools.ps1
```

```powershell
. .\scripts\env.ps1; cd web; npm ci
```

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\dev.ps1
```

Then open <http://127.0.0.1:8787/plan/?example=terrace>.

For live postcode lookups, save a GOV.UK EPC API token to `.secrets/epc_api_token.txt` (git-ignored). Without it, the example plan works and lookups show a friendly "not configured" message.

## Tests

```powershell
. .\scripts\env.ps1; cd web; npm run check
```

`npm run check` runs type checks, lint and 141 unit tests. The tests include:

- **Domain:** band thresholds, cost parsing, the certificate normaliser (against the government's own sample certificates), the rules (dates, cap, compliance statuses) and the planner.
- **Optimiser:** checked against a brute-force reference on 300 random cases with fast-check.
- **Worker:** validation, upstream error mapping, rate limiting, and a test that full postcodes and tokens never reach the logs.
- **Every page:** British English, a title and a description, no inline scripts or styles (CSP), and no broken character encoding.

## Project structure

```
path-to-c/
├─ web/                     # Cloudflare Worker + static site
│  ├─ src/core/             # domain logic: epc, rules, measures, optimise, plan
│  ├─ src/worker/           # Hono API: /api/health, /api/epc/search, /api/epc/certificate/:n
│  ├─ src/client/           # home search, Preact planner, styles
│  ├─ tests/                # Vitest suites + fixtures
│  └─ *.html                # pages (home, plan, rules, methodology, privacy, terms, data licence)
├─ pipeline/                # Python package `pathtoc` (offline data and models)
├─ docs/                    # evaluation, regulations, architecture, decisions
├─ scripts/                 # project-local tooling (setup, env, dev)
└─ PROJECT_STATUS.md        # progress, decisions and next steps
```

## Data and licences

- **Code:** MIT ([LICENSE](LICENSE)).
- **EPC data:** Energy Performance of Buildings Register, licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
- **Address data:** © Ordnance Survey and Royal Mail. It is used only for purposes related to the energy performance of buildings, and their notice is reproduced in full on the site's data licence page.
- **Test fixtures:** sample certificates from the government's [epb-data-warehouse](https://github.com/communitiesuk/epb-data-warehouse), MIT licence.

## How this was built

This project was designed and built with substantial AI assistance (Anthropic's Claude, working as an autonomous coding agent). Fahmi Alshahabi set the goals and constraints, and owns and operates the product. The design rationale, trade-offs and methodology are documented in `docs/` so every part can be explained and challenged.

## Disclaimer

Path to C gives general information, not professional advice. Confirm any plan with an accredited domestic energy assessor and get written quotes before spending money. It is not affiliated with the UK government.
