# PROJECT_STATUS: Path to C

> Living handover file. Read this first when resuming, and update it at every milestone.
> Last updated: 2026-12-24 (check-in: no replies yet, almost no visitors, local figures proposed)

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
| Live site (Cloudflare Workers, free plan) | ✅ Deployed; smoke test passing (13 pages, the sitemap without the `noindex` plan page, the API, a real lookup, and the usage and feedback counts) |
| Live EPC lookup | ✅ Token stored as a Worker secret |
| GitHub repo, CI (web and pipeline jobs), Dependabot | ✅ |
| Tests | ✅ 432 Vitest, 91 Playwright (desktop and mobile, axe WCAG 2.1 AA), 62 pytest |
| Data study (1.1M certificates) | ✅ docs/DATA_REPORT.md, /insights/ page |
| **Model backtest** (587 real before/after EPCs) | ✅ In-order median error 1 point; 94% inside the 90% range; Brier 0.096 against 0.195 (DATA_REPORT §5) |
| **Out-of-order correction** | ✅ 0.25 × measured slope, chosen by backtest (ADR-011) |
| **Solar PV evidence** | ✅ Median +14 points real against +6 on the certificate; shown on PV lines (the model is unchanged on purpose) |
| **Guides** (6 property types, and homes with a gas boiler) and `sitemap.xml` | ✅ Generated from the study by `web/scripts/build-guides.ts`; tests guard drift |
| **Google Search Console** | ✅ Verified (HTML tag in `web/index.html`), sitemap submitted, live test passes. Home page indexed; indexing requested for the gas boiler guide on 23 December |
| **Link previews** | ✅ Branded 1200×630 images per page type (`web/public/og/`, made by `web/scripts/og-images.mjs` from the study data). A build step adds og:image, og:url and Twitter card tags to every page (`web/scripts/social-meta.ts`). |
| **LinkedIn share links** | ✅ LinkedIn can't fetch `*.workers.dev`, so share pages are served from GitHub Pages (<https://fahmi-alshahabi.github.io/path-to-c/>; `gh-pages` branch, `scripts/publish-share-pages.ps1`). They were checked in LinkedIn's Post Inspector: full preview, no warnings. **Use these links on LinkedIn** (GROWTH.md). |
| **Live robustness sweep** | ✅ 44 real certificates from 22 postcodes through the live API and the production planner: 0 problems (`web/scripts/live-sweep.ts`) |
| **Ko-fi tips** | ✅ Live: <https://ko-fi.com/fahmi_alshahabi>, linked from the footer and each plan; Sponsor button on the repo (`.github/FUNDING.yml`). Ko-fi account: Stripe connected, location confirmed (UK), currency GBP, **Standard off (0% fee on one-off tips)**, About text, website and thank-you message set |
| **First-visit review** (phone and desktop, 2026-12-21) | ✅ Plan page puts the answer (cost and odds) at the top with a jump link; the cap line says whether the whole range or only the middle estimate fits; measure rows readable on phones; search results scroll into view; register addresses lose stray commas; trust list uses ticks and quotes the backtest; "an 80%" grammar; on phones the property header is compact so the summary shows on the first screen, and the insights backtest table fits without sideways scrolling; postcodes with 12 or more certificates (blocks of flats) get a filter box ("12" finds Flat 12 and 12A, not 120) |
| **Lighthouse** (mobile, live, 2026-12-21) | ✅ 100 for performance, accessibility, best practices and SEO on the home, rules, insights, guide and About pages. Plan page 100/100/100; `noindex` by design, and now left out of the sitemap |
| **About page** (`/about/`) | ✅ Who makes it, why it's free and the honest catches, accuracy (backtest), data sources, privacy, AI disclosure, how to report a mistake. Linked from every footer and the home page |
| **Design** (ADR-014, ADR-015) | ✅ Calm, light and precise: the real plan as the hero, one deep green, Inter (self-hosted), soft surfaces instead of borders, grey elevations with only the relevant home in green, postcode search in every header, a running total beside the measures, a link to each official certificate on GOV.UK, build-time charts, and matching logo, link previews and post images |
| **Usage counts** (ADR-013) | ✅ Cookie-free daily counts in a SQLite Durable Object: page views by page, where visitors came from (LinkedIn, share pages, Reddit, search engines), example-plan views, searches, empty searches, plans, errors, and Yes/No answers to "Was this plan useful?". No identifiers; honours Global Privacy Control and Do Not Track; explained on the privacy page. Read them with `npm run stats` in `web/` (token in `.secrets/stats_token.txt`, Worker secret `STATS_TOKEN`) |
| **Post images** | ✅ `docs/launch/`: two 1080×1350 images (the live example plan on a phone; "Did homes reach C as often as the planner said?" from the backtest), with alt text in `docs/launch/README.md`. Made by `web/scripts/post-images.mjs` from the live site and the study's results |
| Docs | ✅ README, ARCHITECTURE, DECISIONS (15 ADRs), REGULATIONS, DATA_REPORT, DEPLOYMENT, MAINTENANCE, GROWTH, INTERVIEW_GUIDE, WALKTHROUGH, CV |
| Public repo | ✅ Public since 2026-12-20, with the live site as its homepage and topics set |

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

1. **Launch, in progress.** Published on Property118 (22 December). Waiting on r/uklandlords' moderators, on Property118's editors (may the planner be named, and can they add the owner's four comment replies?), and on Landlord Today and LandlordZONE. LinkedIn is optional; the drafts are in [docs/GROWTH.md](docs/GROWTH.md).
   - **Proposed 24 December, waiting for the owner's answer:** figures by postcode area. The sample has 300 or more private rentals in 100 of the 105 postcode areas, and the share below C varies widely: Birmingham (B) 47%, Bristol (BS) 32%, Liverpool (L) 26%, Truro (TR) 54%, Carlisle (CA) 56%. A page on the site first, then one short email per local paper in January, each with its own figure. The emails need the owner's go-ahead.
2. ~~Google Search Console~~ Done 2026-12-20: verified (HTML tag on the home page) and sitemap submitted; Google's live test says "Page can be indexed".
   - Indexing was requested for `/guides/gas-boiler/` on 23 December 2026 ("added to a priority crawl queue"). Asking again doesn't speed it up. The home page is already on Google; other pages come through the sitemap.
   - Check that the Sitemaps status changes from "Couldn't fetch" (normal right after submitting) to "Success". The sitemap lists 16 pages since 2026-12-23, when the gas boiler guide was added. Google re-reads it on its own, but you can resubmit it from the same screen.
   - Optional: import the site into Bing Webmaster Tools.
3. ~~Create the Ko-fi page~~ Done 2026-12-20. Tips are live. Share the page in posts where it fits, and add a profile picture or cover on Ko-fi if you like.
4. **Owner:** do the two guided changes in [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md), so the CV claims include hands-on work.
5. **Owner, optional:** regenerate the EPC API token, because it was pasted in chat. Update `.secrets/epc_api_token.txt` and run `wrangler secret put EPC_API_TOKEN`.
6. **Paid landlord report (£9).** Build once usage shows 100 or more plans a week. Needs a Lemon Squeezy or Polar account 🧑.
7. Solar PV: work out *why* real installs beat the certificate (battery, orientation, assessor inputs) before modelling it. That needs more fields from the raw JSON, such as array orientation and pitch.
8. Re-run the backtest when the register grows. The out-of-order heating group has only 28 pairs.
9. **Optional:** a custom domain (about £10 a year, outside the zero budget). It enables the Cache API, adds trust, and lets LinkedIn fetch previews directly (no share pages needed). Update `SITE_URL` in `web/src/site-config.ts` and the sitemap line in `web/public/robots.txt`, then add the domain in Search Console.
10. When reformed EPCs (Home Energy Model metrics) appear, model Route 2.

## Gotchas learned

- **Encoding.** Windows PowerShell 5.1 reads and writes non-UTF-8 by default, and `>` adds a BOM. Read and write UTF-8 explicitly. `tests/content.test.ts` guards the pages, and `bulk.py` reads JSON with `utf-8-sig`.
- **TLS.** PowerShell 5.1 can't complete TLS handshakes with workers.dev. Use `node web/scripts/smoke.mjs`.
- **JSON imports.** Native ESM needs `with { type: "json" }`. CI caught this.
- **Fonts.** Linux fonts are wider. The small-screen E2E test now forces a wide font.
- **Optimiser objective.** Maximising P(C) inside the cap rewarded uncertainty. The within-cap plan maximises expected rating instead (regression test included).
- **Repeat-EPC pairs.** These need identical *recommendations*, not just identical descriptions. About 58% of strict repeats are exact re-lodgements.
- **Live register shapes.** `typical_saving` is `{value, currency}`. RdSAP schema 20 means SAP 9.94, which is not the current methodology.
- **PV fields nest three ways.** `pv_arrays[]`, `photovoltaic_supply.pv_arrays[]` and `photovoltaic_supply[][]`. `epc.py` `_peak_powers` searches all three.
- **Generated content.** `uplift-slopes.json`, `evidence.json` and `web/guides/` are written by scripts. Re-run the scripts, don't hand-edit, and review the diffs. `tests/guides.test.ts` fails if guides drift from `data/study`.
- **One preview at a time.** Vite holds a lock per project, so a second `vite preview` fails, and so do the browser tests, unless they reuse the first one on port 4173.
- **PowerShell pipes.** `| Select-Object -First N` on a native command can stop it early and return exit code 255. Redirect long outputs to a file instead.

## Session log

- **2026-12-20, session 1:**
  - Researched 12 ideas and chose Path to C.
  - Built the core, Worker, UI and tests, then deployed with live EPC lookups.
  - Ran the bulk-data study of 1.1M certificates.
  - Wrote the full handover docs.
- **2026-12-20, session 2:**
  - Parsed installed solar PV size, battery and diverter from the raw JSON.
  - Exported 1,733 before/after certificate pairs (587 strict).
  - Backtested the production planner against them.
  - Adopted a 0.25 × slope out-of-order correction, chosen by asymmetric loss.
  - Surfaced the solar PV finding.
  - Built six data-generated property-type guides, a sitemap and a "Guides" nav item.
  - Refreshed the README screenshots (`web/scripts/screenshots.mjs`) and updated all docs.
  - The owner chose Ko-fi for tips. Built the support links behind `SUPPORT_URL` (ADR-012), checked Ko-fi's fee rules on its help page, and wrote the owner's setup steps.
  - The owner created ko-fi.com/fahmi_alshahabi and connected Stripe. With the owner's go-ahead, Claude used their Chrome to:
    - confirm the location as the UK;
    - set GBP;
    - turn Ko-fi Standard off (0% on one-off tips);
    - set "Tip" wording, a thank-you message, the About text and the website.

    Claude then switched the site's links on, added FUNDING.yml and deployed. It also enabled the repo's Sponsorships feature, so the Sponsor button shows.
  - With the owner's go-ahead, Claude set up Google Search Console in their Chrome:
    - added a URL-prefix property;
    - added the verification meta tag to `web/index.html` (a content test keeps it there) and deployed;
    - verified ownership and submitted `sitemap.xml`;
    - ran the live test, which passed.

    The manual indexing request hit Google's daily quota; retry it later.
  - Added branded link-preview images, LinkedIn share pages on GitHub Pages, the Scotland and Northern Ireland search messages, and a live sweep of 44 real certificates (0 problems).
- **2026-12-21, session 3** (owner: "keep improving so tomorrow's posts have a good thing to share"):
  - Reviewed the live site as a first-time visitor on a phone (375 px) and desktop, through a real search (BS6 5BH) to a real plan, and fixed what got in the way (see "First-visit review" above).
  - Found that the Worker's cache stored *processed* responses, so a formatting change could hide behind old output; cache keys now carry a schema version (`CACHE_SCHEMA` in `web/src/worker/index.ts`; bump it when processing changes).
  - Added the About page, and a content test that keeps the backtest figures on the home, About, insights and methodology pages in step with `evidence.json`.
  - Checked the pages the post drafts link to (example plan, insights `#backtest`, About) on a phone: kept the plan summary on the first screen and made the backtest table fit.
  - GROWTH.md now says how to count searches and plans after a post: Workers Logs, filtered on `route` (kept 3 days on the free plan).
  - Added a filter box for long address lists (blocks of flats).
  - Ran Lighthouse on six live pages (all 100s on the content pages). It showed the sitemap listed the `noindex` plan page, which Search Console reports as an error; the sitemap now skips any `noindex` page (`web/scripts/sitemap.ts`), and the smoke test checks it.
  - Copy fixes: a locked-in C showed its expiry as a raw ISO date, and a home 1 point short read "1 SAP points"; a sweep test now checks every status message for both. Expired certificates are marked in the address list.
  - Home FAQ gained three questions (free and the catch, Scotland and NI, old EPCs); the methodology page explains how a plan is judged against the cap.
  - The plan's next steps named a GOV.UK service that now redirects ("Find energy grants for your home" is now "Get Home Energy Advice"). They now link to it, to the Boiler Upgrade Scheme and to "Get a new energy certificate". All 12 external links on the site returned 200 on 2026-12-21.
  - The guides index now shows the six property types as a table (below C, within the cap, median cost), generated by `renderIndex()`; a phone test checks it fits.
  - The About page gained an accessibility section (what's checked, and where to report problems).
  - End of session 3: live version `0fcdab0a` matches `main` (6345403); CI green; smoke 7/7.
  - The owner chose to keep improving rather than freeze before the posts.
  - Added cookie-free usage counts (ADR-013), so the launch can be measured beyond Workers Logs' 3-day window. The example plan (the main LinkedIn link) runs in the browser and never reached the logs; now it does. The deploy-only Cloudflare login can't create D1 or KV, so the counts live in a SQLite-backed Durable Object that deploys with the Worker. Checked end to end on a local Worker before deploying.
  - Made ready-to-post images for LinkedIn (`docs/launch/`), each with alt text. The phone screenshot showed two awkward line breaks on the live site ("short of / C", "£3,510– / £5,120"); headings and notice headlines now use `text-wrap: balance`, and the summary keeps its cost range on one line.
  - Page views from crawlers, Lighthouse and headless browsers aren't counted, so test runs don't inflate the launch numbers.
  - Checked the live counter with one real browser journey (home, search, plan), so **21 December's counts include one test visit by Claude**.
  - Added "Was this plan useful?" Yes / No buttons to each plan, counted anonymously. A No swaps the Ko-fi tip for a link to report what was wrong. The answers are read with `npm run stats`, like the other counts.
  - The smoke test now also checks the feedback route (8 checks). Run it about 20 seconds after a deploy: a check that ran within seconds hit the previous version.
  - Live version `5b37339c` is the web code of `main` at 2291067; CI green; smoke 8/8.
  - Refreshed the README screenshots from the live site, and corrected a stale README line: detached houses (31%), not bungalows (35%), are the hardest type to bring to C within the cap (DATA_REPORT §6).
  - **Redesign** (owner: "the website looks trashy and ugly"). Rebuilt the look of every page around one idea, a street climbing to band C (ADR-014). The routes now sit side by side, settings stay beside the measures with a live total, insights use real charts, and the guides have a drawing per property type. Regenerated the logo, link previews, post images, share pages and README screenshots to match.
  - Live version `99b0e25f` is the web code of `main` at 66b2c27; CI green; smoke 8/8; Lighthouse (mobile) 100 in all four on the home and guides pages, with no layout shift. Share pages republished; paste a share link into LinkedIn's Post Inspector once to refresh its cached preview.
  - **Second redesign** (owner: "make it apple or amazon level, professional and trustworthy"). Moved from a colourful dusk street on dark grounds to a calm, light system with the product as the hero (ADR-015). Added header search on every page, the odds ring, the cap meter, the following "Your plan" panel and the GOV.UK certificate link. All brand images regenerated.
  - Live version `5f1b0403` is the web code of `main` at 32a2187; CI green; smoke 8/8; Lighthouse (mobile) 100 in all four on the home page, and 99/100/100/100 on insights, with no layout shift. Share pages republished and their images confirmed.
  - Launch plan changed: Reddit first, LinkedIn optional (owner would rather not use their own profile). The Reddit draft now has one link and suits a new account; GROWTH.md has the account name, bio and picture (`docs/launch/avatar.png`). The drafts no longer state the 2030 rules as settled law. Reddit is closed to Claude in Chrome, so the owner signs up and posts.
  - **Launch started.** The owner posted the data post to r/uklandlords on 21 December; it's in the moderators' queue (new accounts need 90 days and 30 karma to skip review), with an answer due in 24 to 48 hours. A readers' article for Property118 was submitted the same day with the owner's go-ahead (the site confirmed it; GROWTH.md has the text). Their editors decide within two working days. The editor acknowledged it that evening and asked how best to get in touch; with the owner's go-ahead, Claude replied from the owner's Gmail that email is best.
  - Search Console: the home page is **on Google**, and the sitemap was read successfully (15 pages). "Request indexing" hit the daily quota again. (Corrected 24 December: Google had *found* all 15 pages, but its report for 21 December showed only the home page indexed.)
  - Checked other places to post (GROWTH.md, "Other places"). With the owner's go-ahead, Claude sent the data story as a press pitch on 21 December: by email from the owner's Gmail to Landlord Today, and through LandlordZONE's contact form to its newsroom. Gmail shows it sent with no bounce, and LandlordZONE confirmed receipt. Replies come to the owner's inbox.
  - **Property118 published the article** on 22 December: <https://www.property118.com/do-epc-upgrades-really-add-the-points-they-promise/>. The README, insights page and About page link to it. By the morning of 23 December it had four comments, one asking for the planner's name. Their rules don't allow that, so with the owner's go-ahead Claude emailed the editors on 23 December to ask. Claude can't post the four comment replies, because **Property118's terms ban automated use, including sending comments**. The owner chose to ask the editors to add them, so a second email went the same day; their answer comes to the inbox the editors already write to. Claude only read those terms on 23 December, after submitting the article through their form on 21 December. GROWTH.md has the details and a profile bio (a website is allowed there). The visit counter now recognises Property118, Landlord Today and LandlordZONE.
  - **Rules page updated for the government's two responses of 16 December 2026 on new-style EPCs** (the 20 December check missed them). It now covers the launch in the second half of 2027, today's rating staying on EPCs until at least 2030, no C for heating in a home heated only by gas, smart readiness as the other option, and wider EPC requirements (HMO rooms, short-term lets, listed buildings). REGULATIONS.md has the sources. The planner's messages, methodology page and home FAQ match.
  - New study figure: of 116,923 private rentals with a mains gas boiler (first published as 116,934, corrected the same day), **67.4%** are at C or above on today's rating (`gas_boiler_rentals` in `data/study/study-summary.json`). It answers a reader's question on Property118, and appears on the rules page and home FAQ. A test keeps the pages and the study in step, and another ties the rules page's check date to the planner's. Rerunning the study left every other published figure unchanged.
  - Press: no reply yet from Landlord Today or LandlordZONE (checked 23 December).
  - Live version `015f817b` is the web code of `main` at 750889e; CI green; smoke 8/8. The rules page, home FAQ, Property118 links and privacy page were checked on the live site.
  - **New guide: "Can a rental with a gas boiler reach EPC C?"** at `/guides/gas-boiler/` (owner: "Yes, build it"). It answers a question a Property118 reader raised, is aimed at Google searches, and uses the study's own figures: 67% of gas-heated rentals are at C already, 59% of the rest have a likely route within the cap, and 93% of those plans keep the boiler (DATA_REPORT §7). The government's own example of a gas-heated home that meets the 2030 standard is on the page and in REGULATIONS.md.
    - New data step `pathtoc.gas_boilers` and `data/study/gas-boilers.json`. Every other published figure stayed the same when the study and simulation were rerun.
    - The count of rentals with a mains gas boiler was corrected (116,934 to 116,923): 11 homes had an electric boiler beside gas warm air.
    - The labels under the insights page's chart now line up with the bar. The tables with bars, there and in the new guide, have row headings for screen readers, and the axe checks now include that rule.
    - With the owner's go-ahead, Claude asked Google to index the page through the owner's Search Console the same day; Google confirmed the request.
    - Search traffic takes weeks to show. Check Search Console → Performance for "gas boiler" queries from mid-January.
  - Live version `6bee56e1` is the web code of `main` at df9b6e0; CI green; smoke 8/8; Lighthouse (mobile) 100 in all four on the new guide. Share pages republished.
- **2026-12-24, check-in** (owner: "what can we do now"):
  - No reply from Property118's editors, Landlord Today or LandlordZONE, and no email from Reddit about the r/uklandlords post. Newsrooms are likely to be quiet until January.
  - Visitors: 2 page views on 23 December and 1 on 24 December by 14:15. The Property118 article has sent none, because it can't name or link to the planner.
  - Google: no clicks or impressions yet. Its latest page report (21 December) shows one page indexed, the home page. The gas boiler guide hasn't been crawled.
  - Smoke test 8/8. No open issues or pull requests on GitHub.
