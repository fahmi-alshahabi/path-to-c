# Architecture decision records

Short records of the decisions that shape Path to C: the context, the choice, and what it costs.
Newest last.

---

## ADR-001: Plan for the "legacy EER" route first

**Context.** The January 2026 government response sets out two compliance routes. Route 1: an EPC showing band C on today's Energy Efficiency Rating (EER), lodged by 30 September 2029, counts until it expires. Route 2: the new Home Energy Model (HEM) metrics. HEM-based EPCs don't exist yet.

**Decision.** Optimise for EER ≥ 69 by 30 September 2029, and explain Route 2 without modelling it.

**Consequences.** The product works with today's data and targets the cheapest lock-in for landlords, with a clear deadline that motivates action. It needs revisiting once HEM-based EPCs are lodged.

## ADR-002: Use the certificate's own step ratings as the primary signal

**Context.** Each recommendation on an EPC prints the cumulative rating after that step. The assessor's software calculates these figures for the specific home.

**Decision.** Derive each measure's uplift from consecutive printed ratings. Use data-driven models later, to calibrate uncertainty and handle measures used out of order.

**Consequences.** The plans are as property-specific as the data allows from day one. Additivity is an approximation when steps are skipped, so out-of-sequence measures carry extra uncertainty (ADR-004).

## ADR-003: Exhaustive subset search, not heuristics or an ILP solver

**Context.** We need the cheapest subset of measures meeting a probability target, with exclusive groups (one heating system, one glazing type) and a cost cap. Certificates list 3–8 measures, at most about 15.

**Decision.** Enumerate every subset (2ⁿ, capped at n = 20).

**Consequences.** The result is exact and easy to explain and test: a property test checks it against brute force. It runs in well under a second in the browser. The cost grows exponentially, but n is small by nature.

## ADR-004: Report probability, not a single predicted rating

**Context.** Two assessments of the same home often differ by a few points, and the rating threshold (69) is sharp.

**Decision.** Model the final rating as Normal(μ, σ²), where σ² combines reassessment variance (provisional σ = 3), rounding (0.5 in sequence) and an out-of-sequence term of max(0.75, 0.2 × uplift). Show P(rating ≥ 68.5), and let the user choose the target probability (70–95%).

**Consequences.** Plans aim a few points above the line, which is honest and protects landlords from a near-miss. The σ values are flagged as provisional until the repeat-EPC study calibrates them.

## ADR-005: Cloudflare Workers with static assets for hosting

**Context.** The budget is £0, and the owner wants minimal ongoing involvement. Alternatives considered:

- **Vercel Hobby:** non-commercial use only.
- **Render free tier:** sleeps and cold-starts.
- **Google Cloud Run:** a card-backed billing account that can bill for egress.
- **Oracle Cloud Always Free:** a VM to administer.

**Decision.** Cloudflare Workers on the free plan: static assets plus one Worker for `/api/*`.

**Consequences.** Hard free-plan limits mean no surprise bills. Requests are served at the edge, and static asset requests are free. The trade-offs are 10 ms of CPU per request (fine, because the API is I/O-bound) and the Cache API not working on `*.workers.dev`, so we rely on `Cache-Control` and browser caching until a custom domain exists.

## ADR-006: Compute plans in the browser; keep state in the URL; no database

**Context.** Plans depend on private inputs such as property value, quotes and completed work.

**Decision.** The Worker only proxies public EPC data. The planner core runs client-side. User inputs live in the query string, so plans are shareable links.

**Consequences.** We hold no personal data and have no database to secure, back up or pay for, which keeps GDPR obligations minimal. The trade-off is that saved portfolios across devices would need a future storage design.

## ADR-007: TypeScript core shared by browser and Worker; Python for offline data work

**Decision.** One TypeScript domain core (`web/src/core`) with no DOM or Worker dependencies, used by both runtimes. Python (`pipeline/`) does bulk ingestion and modelling, and exports small JSON artefacts that the core reads.

**Consequences.** The core has a single implementation, tested once. The language boundary is a versioned JSON contract.

## ADR-008: Strict Content Security Policy; no third-party scripts or fonts

**Decision.** `default-src 'self'`, with no inline scripts or styles (enforced by a test over every page). The EPC chart is SVG with attributes rather than inline styles. Analytics, if added, must be cookieless and explicitly allow-listed.

**Consequences.** A strong XSS posture and fast pages. Visual features must avoid inline styles.

## ADR-009: No accounts; monetise through merchant-of-record licence keys (planned)

**Context.** The revenue goal is modest (any income), and support time is limited.

**Decision.** Keep the planner free. If a paid tier is added (printable detailed report or portfolio mode), sell it through a merchant of record that issues licence keys (e.g. Lemon Squeezy or Polar), validated by the Worker.

**Consequences.** We don't handle payment data or user accounts, and VAT and receipts are handled by the merchant of record. The trade-off is a fee per sale of roughly 4–5% plus a fixed amount.

## ADR-010: Hand-written CSS design system

**Decision.** Use CSS custom properties and cascade layers, with no CSS framework.

**Consequences.** About 4 KB of gzipped CSS, full control over accessibility and print styles, and no build-time dependency. Building it takes slightly longer than using a component library.

## ADR-011: Shift out-of-order uplifts by a quarter of the measured slope, chosen by backtest

**Context.** The certificate's step ratings assume its own order (ADR-002). A plan that skips an earlier step starts a later one from a lower rating. The register shows heating upgrades gain about 0.5 points of uplift per point lower the home starts (DATA_REPORT §3), but that slope compares different homes. Applying it fully would assume the within-home effect equals the between-home one.

**Decision.** Shift each out-of-order step by `factor × slope × gap`, where `gap` is how far the plan's running rating is below the certificate's starting point for that step. Add the shift's own size to the step's standard deviation. Set `factor` to 0.25 using a backtest of the production planner on 587 real before/after EPC pairs (DATA_REPORT §5). On out-of-order heating upgrades:
- factor 0: mean error +1.5 (cautious);
- factor 0.25: 0.0;
- factor 0.5: −1.4 (over-promising), though the lowest mean absolute error.

Over-promising is the costly error in a compliance tool, so the unbiased setting wins.

**Consequences.**
- Heating-first plans are forecast more accurately (MAE 6.0 → 5.3), and 0.6% more rentals in the simulation can reach C within the cap.
- Slopes are clamped to [−0.9, 0]. A property test checks that a subset never overshoots the certificate's own path.
- The evidence is thin (28 heating pairs). Re-run the backtest when the register grows (`pathtoc pairs` and `web/scripts/backtest.ts`).
- Model parameters now flow from the pipeline into the app as reviewed JSON files (`uplift-slopes.json`, `evidence.json`).

## ADR-012: Voluntary tips through a plain Ko-fi link

**Context.** The goal is any income (even £10) at zero cost. A paid report needs a payment integration, and enough users to justify it (ADR-009). The site has no accounts and a strict CSP with no third-party scripts (ADR-008).

**Decision.** Ask for voluntary one-off tips on Ko-fi through plain outbound links: one in the footer, and one box after each plan's next steps, hidden when printing. There is no Ko-fi widget, script, iframe or hosted button image. One setting, `SUPPORT_URL` in `web/src/site-config.ts`, turns on every link plus the privacy and terms notes; while it's `null`, nothing is rendered. The owner uses Ko-fi's free option (0% fee on one-off tips).

**Consequences.**
- Ko-fi receives nothing until a visitor clicks. Then `Referrer-Policy: strict-origin-when-cross-origin` and `rel="noreferrer"` keep the plan's URL, which contains a certificate number, away from Ko-fi.
- A plain link converts worse than a floating widget. That's the price of the CSP and the privacy promise.
- Tips go straight to the owner's PayPal or Stripe account, so Path to C never handles payment data. Processor fees (about 3% + 30¢) apply.
- The paid report (ADR-009) remains the next step if usage grows.

## ADR-013: Cookie-free daily usage counts in a Durable Object

**Context.** After a launch post, the owner needs to know whether anyone came, from where, and whether they made plans. That decides whether the paid report (ADR-009) is worth building, and gives honest numbers for a CV. Workers Logs keep only 3 days on the free plan, and the example plan (the main LinkedIn link) runs entirely in the browser, so it never reached the logs. The privacy promise rules out cookies, identifiers and third-party analytics scripts (ADR-008). The Cloudflare login is deliberately deploy-only, so it can't create a D1 database or a KV namespace, and Workers Analytics Engine needs a separate read token from the dashboard.

**Decision.** Count events as plain numbers per UTC day in one SQLite-backed Durable Object (`UsageCounter`, `web/src/worker/counter.ts`). A Durable Object deploys with the Worker under the existing login and is included in the free plan.
- The Worker counts what it already sees: `search`, `search:empty`, `plan` and `error:<status>` for the EPC API.
- Each page sends one `navigator.sendBeacon` to `/api/visit` with its page key and the referring site's host name. The Worker reduces the host to a coarse label (such as `linkedin`, `reddit`, `property118`, `share-page`, `google`, `other` or `direct`) before counting. A click within the site sends no source.
- Event names come only from fixed patterns (`web/src/worker/usage.ts`), so no postcode, address, certificate number, IP address or identifier can enter a count.
- At the end of each plan, "Was this plan useful?" (Yes / No) is counted as `useful:yes` or `useful:no`, with the example plan kept apart (`/api/feedback`). After a No, a link to report what was wrong replaces the tip.
- Counting runs in `waitUntil` after the response, and a failure is only logged.
- The beacon runs only on the live site, never when the browser sends Global Privacy Control or Do Not Track, and is rate-limited under its own key. Cross-site requests and requests marked `X-No-Count` (the smoke test and the live sweep) are ignored.
- `GET /api/stats` returns the counts to the owner with a bearer token (`STATS_TOKEN`, a Worker secret); `web/scripts/stats.mjs` prints them as tables.

**Consequences.**
- The owner gets a lasting daily history of page views, searches, plans, errors and referring sites, including example-plan views, at no cost.
- Page views from browsers that block the beacon or send a privacy signal are missed, so treat the numbers as a floor. Searches and plans are counted on the server, so they are complete.
- There are no unique-visitor counts, by design: that would need an identifier.
- One object serialises every write. That is far beyond today's traffic; shard by day if it ever isn't.
- The privacy page explains the counts, and a test keeps the explanation in place.

## ADR-014: A visual identity drawn from the subject

*The colours, typeface and first screen described here were replaced by ADR-015 the same day. The rest stands.*

**Context.** The first design worked, but the owner's verdict was that it looked "trashy and ugly", and it did look like a template: a washed-out gradient, the system font, grey-bordered cards inside cards, and content pages that left half the screen empty. Nothing in it said homes or energy ratings. Visitors from a post decide in seconds whether a tool is credible.

**Decision.** Build one identity from the product's own subject, still in hand-written CSS (ADR-010).
- **One picture:** a hillside terrace at dusk with a house per EPC band, climbing from G to A in the certificate's colours. C has its lights on and its door open. `web/scripts/illustrations.mjs` draws it, the rooftops behind page titles and one drawing per property type from the same few shapes, so they match and cost nothing to change.
- **Colour with meaning:** a deep night ground frames every page. Band C's green means "go to C" (the main button, the answer, the goal). The other band colours appear only as data. Bad news is never green.
- **Type:** Rethink Sans (SIL Open Font License), self-hosted as one 35 KB variable font and preloaded, with a size-matched fallback so text doesn't jump. No request goes to a font service.
- **Rules and space, not boxes:** plans are ledgers with hairlines. The two routes sit side by side, and the settings stay beside the measures, showing the plan's cost and odds as you tick.
- **Charts drawn at build time** (`web/scripts/charts.ts`) as attribute-only SVG, so they pass the strict CSP and need no script.
- **Long pages get an "On this page" list**, built from their headings (`web/scripts/page-shell.ts`).

**Consequences.**
- CSS grew from about 4 KB to 6 KB gzipped, plus the font. The home page is about 60 KB in total before the browser's own work.
- The phone menu is an HTML popover, so it needs no JavaScript. Browsers from before mid-2024 show the links in full instead.
- Link previews, post images and README screenshots share the brand module (`web/scripts/brand.mjs`), so they change together.
- Every page is still checked for WCAG 2.1 AA, sideways scrolling and printing. New tests keep the home page's sample plan equal to the planner's real output, and every bar equal to the figure beside it.

## ADR-015: Calm and precise, with the product as the hero

**Context.** ADR-014 gave the site a character: a dusk street in seven colours on dark grounds. The owner then asked for the polish of the best consumer brands, and for it to look "professional and trustworthy". A colourful drawing on the first screen worked against that. People weighing thousands of pounds of work want calm, clarity and proof.

**Decision.** Keep what ADR-014 got right (generated drawings, build-time charts, ledgers, one meaning for green) and change the register.
- **Light and quiet:** near-black type on white, soft grey surfaces instead of borders, one deep green for actions and the goal. One dark section on the home page gives the deadline its weight. The certificate's band colours appear only on the rating ladder and band tags.
- **The product is the picture:** the home page shows a real plan straight after the search. The drawings became grey elevations, like an architect's model, with only the home that matters in green. The street now closes the home page.
- **Proof beside the claim:** the data source, the 143-home test and independence sit under the search. Every real plan names its certificate and links to the official record on GOV.UK.
- **Search everywhere:** each page's header has a postcode search, a plain GET form that works before any script runs.
- **A running total:** a panel follows the reader down the list of measures, with the odds as a ring and the cap as a meter, and updates as they tick.
- **Type:** Inter (SIL Open Font License), self-hosted, with optical sizes so large headings and small print are each drawn for their size.

The aim was a standard, not a likeness: no other brand's typeface, artwork, icons or layouts were copied.

**Consequences.**
- CSS is about 8 KB gzipped and the font 71 KB (Rethink Sans was 35 KB). It's preloaded, with a size-matched fallback, so text doesn't jump.
- The rating ladder is defined once (`web/src/client/ladder.ts`) and drawn by both the planner and the build.
- The home page's sample figures (cost, odds, cap, combinations, ladder) are all checked against the planner's real output by a test.
- The link to GOV.UK depends on that service's address format, so it's on the monthly link check.

## ADR-016: Local figures by postcode area, on one page with a tile map

**Context.** The site had good answers but few visitors. Local papers and landlords ask "what about here?", and the government's figures by council cover all homes, not rentals alone. The study's tables hold only the first half of each postcode (BS6), by design.

**Decision.** Publish the share of private rentals below C for each postcode area with 300 or more homes, on one page (`/insights/areas/`).
- **Postcode areas, not councils:** the data supports them without adding any location detail to the tables. The page says that an area is wider than the town it's named after, and links to the council figures.
- **One page, not 100:** a page per area would be nearly identical copies, which readers and search engines both dislike. A link such as `#BS` opens one area, so an article can still point at its own.
- **Tiles, not a map of boundaries:** real boundaries would hide London and need Ordnance Survey mapping. Equal tiles make every area as easy to find and tap. The layout was found by a small optimiser, then adjusted by hand.
- **Stricter counting than the national study** (DATA_REPORT §8): one bulk survey was enough to move Redhill by 18 points. Every figure comes with its margin.
- **The table is the only copy of the numbers.** The search, card and map read it, so they can't disagree, and the page still works without scripts.

**Consequences.**
- The search runs in the browser, so a typed postcode, town or county is never sent anywhere.
- Place names are hand-written. Over 1,000 were checked against the register's own addresses, and tests check that each one finds its area.
- Figures quoted in print won't change when the study is refreshed, but the page will. The page shows its dates, and MAINTENANCE.md says to check quoted figures.
