# Path to C

[![CI](https://github.com/fahmi-alshahabi/path-to-c/actions/workflows/ci.yml/badge.svg)](https://github.com/fahmi-alshahabi/path-to-c/actions/workflows/ci.yml)

**The cheapest realistic route to EPC band C for a rental home in England or Wales.** Free and independent, with no sign-up.

**Live: <https://path-to-c.path-to-c-web.workers.dev>** · [Example plan](https://path-to-c.path-to-c-web.workers.dev/plan/?example=terrace) · [Data insights](https://path-to-c.path-to-c-web.workers.dev/insights/) · [Rentals by area](https://path-to-c.path-to-c-web.workers.dev/insights/areas/) · [Guides by property type](https://path-to-c.path-to-c-web.workers.dev/guides/) · [About](https://path-to-c.path-to-c-web.workers.dev/about/) · [Support it on Ko-fi](https://ko-fi.com/fahmi_alshahabi)

From 1 October 2030, every private tenancy must meet a higher energy-efficiency standard. A home rated **C on today's EPC rating, on an EPC lodged by 30 September 2029,** counts as compliant until that EPC expires. Path to C reads the property's own EPC from the government register, tests every combination of the measures the assessor recommended, and shows the **cheapest plan that is likely to reach C**. It also covers:

- **Honest odds:** a probability, not a promise, because reassessments vary.
- **The cost cap:** the £10,000 cap, the lower cap for homes under £100,000, spend since October 2025, and the exclusions for fossil-fuel heating and the Boiler Upgrade Scheme.
- **Exemptions:** high cost, cost cap, solid wall insulation, consent and the others.
- **Shareable plans:** the URL holds every setting, nothing is stored server-side, and plans print to PDF.

![Home page: a postcode search under the heading "The cheapest realistic route to EPC C", with an example plan below](docs/images/home.jpg)

| Your EPC, the answer and the deadlines | The cheapest likely route beside a safer one |
|---|---|
| ![Plan overview](docs/images/plan-overview.jpg) | ![Cheapest route](docs/images/plan-cheapest-route.jpg) |

## What the data shows

From 1,126,300 certificates lodged in 2025–26, and the production planner run over 20,000 real private rentals ([full report](docs/DATA_REPORT.md)):

- **36%** of private rentals assessed under today's method (RdSAP 10) are below band C.
- **Where you are matters:** it runs from 23% around Slough to 56% around Carlisle. Where more rentals are below C, fewer can get there within the cap. See [the map and figures for 100 postcode areas](https://path-to-c.path-to-c-web.workers.dev/insights/areas/).
- **53%** of those can likely reach C within the £10,000 cap. Detached houses are hardest at 31%, then bungalows at 35%; terraced houses do best at 58%.
- **1 in 6** homes assessed twice with no recorded change landed in a different band. Hence plans aim above the line. Reassessment noise is about 3 SAP points, checked against 404 repeat EPCs.
- Heating upgrades show clear **diminishing returns**: about −0.5 points of uplift per point the home already scores.
- **Backtested on real before/after EPCs.** For 143 homes that did their certificate's first steps, the planner's forecast of the next EPC had a median error of **1 point**, and 94% of outcomes fell inside its 90% range. All 25 homes it gave an 80–95% chance of C reached C.
- **Solar PV beats its certificate estimate:** +14 points (median) on the next EPC against +6 on the certificate's step, across 252 homes where PV was the only recorded change.

These findings were published as an article on [Property118](https://www.property118.com/do-epc-upgrades-really-add-the-points-they-promise/), a UK landlord news and discussion site, in December 2026.

## How it works

```
 Browser                                   Cloudflare (free plan)                  GOV.UK
┌────────────────────────────┐   /api/*   ┌──────────────────────────────┐  HTTPS  ┌──────────────────────┐
│ Static pages (Vite build)  │ ─────────► │ Worker (Hono, TypeScript)    │ ──────► │ EPC register API     │
│ Planner (Preact)           │ ◄───────── │ validate · rate-limit ·      │ ◄────── │ (bearer token,       │
│  └ core: rules, optimiser, │   JSON     │ normalise · cache headers    │         │  OGL + OS/RM notice) │
│    uncertainty, costs      │            └──────────────────────────────┘         └──────────────────────┘
└────────────────────────────┘
        ▲ calibration + insights
┌───────┴─────────────────────────────────────────────────────────────────────────┐
│ Python pipeline (offline): range-download a bounded slice of the 20 GB bulk     │
│ file → stream-inflate → Parquet → repeat-EPC study, measure uplifts and slopes, │
│ before/after pairs → run the production planner over 20,000 rentals, and        │
│ backtest it against 587 real before/after EPCs                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

**Normalise.** The Worker turns the register's schema-dependent JSON into a stable `PropertySnapshot`. Each measure's uplift is the difference between consecutive "rating after this step" values printed on the EPC.

**Plan.** The TypeScript core runs in the browser:
- it enumerates all subsets of the recommendations, allowing at most one heating system and one glazing type;
- it models the final rating as Normal(μ, σ²); steps used out of the certificate's order are shifted by a quarter of their measured diminishing-returns slope, a share chosen by backtest;
- it returns the cheapest plan with P(rating ≥ 68.5) at or above the target, a safer plan, and the best plan within the cap when C costs more than the cap.

**Rules.** `rules.ts` encodes the January 2026 government response: dates, the cap and property value adjustment, what counts towards the cap, exemptions, and the current EPC's status.

**Docs**

| Document | What it covers |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | How the system fits together |
| [Decision records](docs/DECISIONS.md) | 16 design decisions and their trade-offs |
| [Regulations](docs/REGULATIONS.md) | The rules the planner implements |
| [Data report](docs/DATA_REPORT.md) | The study's method, numbers and limitations |
| [Deployment](docs/DEPLOYMENT.md) | Deploying, rolling back and free-plan limits |
| [Maintenance](docs/MAINTENANCE.md) | What to check and how often |
| [Growth](docs/GROWTH.md) | Monetisation and distribution plan |
| [Idea evaluation](docs/IDEA_EVALUATION.md) | Why this product was chosen |
| [Walkthrough](docs/WALKTHROUGH.md) | A 4-hour learning path through the code |
| [Interview guide](docs/INTERVIEW_GUIDE.md) | Questions and answers about the project |

## Tech stack

| Area | Choice | Why |
|---|---|---|
| Hosting | Cloudflare Workers with static assets | £0 with hard limits (no surprise bills), served at the edge |
| API | Hono 5 on Workers, TypeScript | Express-like and tiny; testable in Node |
| UI | Vite 8 multi-page build, Preact 11, hand-written CSS | About 22 KB gzipped of planner JS and 8 KB of CSS; one self-hosted 71 KB font; strict CSP |
| Core logic | Pure TypeScript | One implementation shared by browser and Worker |
| Data | Python 3.11, httpx, pandas, pyarrow | Bounded bulk sampling, Parquet, statistics |
| Quality | Vitest, fast-check, Playwright, axe, Biome, `tsc`, pytest, Ruff, strict mypy | Correctness, accessibility, consistency |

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

Then open <http://127.0.0.1:8787/plan/?example=terrace>. For live postcode lookups, save a GOV.UK EPC API token in `.secrets/epc_api_token.txt`, which is git-ignored.

## Tests (783 automated)

Run the web suites with:

```powershell
. .\scripts\env.ps1; cd web; npm run check; npx playwright test
```

Run the pipeline suite with:

```powershell
cd pipeline; pytest -q
```

- **589 Vitest tests:**
  - domain logic, checked against the government's own sample certificates;
  - the optimiser, compared with brute force on 300 random cases (fast-check), plus a property test that the out-of-order correction never overshoots the certificate's own path;
  - the Worker: validation, error mapping, rate limiting, and a test that no full postcode or token is ever logged;
  - the usage counter: event names built only from fixed patterns, the beacon's validation and rate limit, the locked stats route, and the Durable Object's SQL run against Node's built-in SQLite;
  - every page: CSP compliance, encoding and metadata. The generated guide pages must match the data they were built from, every page that quotes the backtest must match `evidence.json`, the gas boiler figures must match the study, claims made in words ("two in three") must still hold, and the rules page's check date must match the planner's. The home page's sample plan must equal the planner's real output, and every chart bar must match the figure beside it;
  - the local figures: all 105 postcode areas are found by postcode, by name, by county and by every place listed for them, each one is on the map in the right shade, and every number and claim on the page matches the data.
- **115 Playwright tests** on desktop and mobile: search, planner, local figures (search, map, deep links, no scripts), quotes, plan feedback, errors, print, small screens under a wide-font stress test, results, plan summary (within the cap, over it, or out of reach) and tables in view on a phone, and **axe WCAG 2.1 AA** checks on 14 pages, the open phone menu and a long, filtered results list.
- **79 pytest tests:** cross-language contract tests ensuring Python reads certificates exactly as the web app does, solar PV parsing, before/after pair detection, and the aggregates behind the guides and local figures.
- **Post-deploy smoke test:** `node web/scripts/smoke.mjs <url>`.
- **Lighthouse** (mobile, live site, 21 December 2026): 100 for performance, accessibility, best practices and SEO on the home, rules, insights, guide and About pages. The plan page scores 100 on the first three; it's deliberately `noindex`, because plans are per certificate.
- **Model backtest:** `web/scripts/backtest.ts` scores the production planner against 587 real before/after EPCs ([data report §5](docs/DATA_REPORT.md#5-backtest-does-the-planner-predict-the-next-epc)).

## Data and licences

- **Code:** MIT ([LICENSE](LICENSE)).
- **EPC data:** Energy Performance of Buildings Register, licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
- **Address data:** © Ordnance Survey and Royal Mail. It's used only for purposes related to the energy performance of buildings, and their notice is reproduced in full on the site's data licence page.
- **Published outputs:** the data study publishes aggregates only, never addresses, UPRNs or full postcodes.

## How this was built

This project was designed and built with substantial AI assistance (Anthropic's Claude, working as an autonomous coding agent). Fahmi Alshahabi set the goals and constraints, and owns and operates the product. The design rationale, trade-offs and methodology are documented in `docs/` so every part can be explained and challenged.

## Disclaimer

Path to C gives general information, not professional advice. Confirm any plan with an accredited domestic energy assessor and get written quotes before you spend money. It isn't affiliated with the UK government.
