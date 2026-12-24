# Interview guide: talking about Path to C

How to discuss this project credibly in software engineering and data science interviews. Read [WALKTHROUGH.md](WALKTHROUGH.md) first, so every answer is grounded in code you've actually read.

## Be honest about how it was built

This project was built with an AI coding agent (Claude). Say so up front; interviewers respect it. Then show what you own: the product decisions, the constraints, and a deep understanding of *why* each part works. Suggested framing:

> "I set the brief: a real product on a £0 budget that I could defend technically. I used an AI coding agent as an engineering partner. My job was product direction, constraints and review, and I've since worked through the whole codebase and made changes myself. Happy to go deep on any part."

Only claim the hands-on changes you've actually made (see the exercises in the walkthrough).

## The 60-second pitch

> "From October 2030, privately rented homes in England and Wales must reach EPC band C. Homes rated C on today's EPC by September 2029 are compliant until the EPC expires. Path to C reads a property's real certificate from the government API. It treats the assessor's step-by-step ratings as data, enumerates every combination of recommended measures, and returns the cheapest plan with at least an 80% chance of a reassessment rating it C. It's a TypeScript core shared between a Cloudflare Worker and a Preact front end, with a Python pipeline that calibrates the uncertainty from repeat certificates of unchanged homes. It runs for £0, with 200+ automated tests including property-based and accessibility checks."

## Likely questions, with strong answers

### Product and design

**Why this problem?**
There's a dated legal deadline, around 2.5 million homes affected and an average spend of about £5,400. The free tools were either generic (bedrooms plus band) or gated behind a membership. The data is open, so the product could rest on real data science rather than rules of thumb.

**Why Cloudflare Workers?**
It has hard free-plan limits, so there are no surprise bills (ADR-005). Static pages don't count against the request quota. The API is an I/O-bound proxy, so the 10 ms CPU limit doesn't bite. I rejected Vercel Hobby (non-commercial terms) and Cloud Run (a card-backed billing account that could bill for egress).

**Why is there no database?**
The planner runs in the browser, and the URL holds the state (ADR-006). We store nothing about users, which shrinks the security and GDPR surface to almost nothing. The trade-off is no cross-device saved portfolios.

**Why does the plan run client-side?**
Privacy (quotes and property value never leave the browser), zero server CPU, and instant re-planning when a checkbox changes.

**How did you decide what to fix before launch?**
By walking the real journey as a first-time visitor on a 375 px phone and on desktop: a real postcode, a real address, a real plan. Four things stood out:
- The answer (cost and odds) was two screens down on a phone, so the plan now opens with a two-line summary and a jump link.
- "This plan fits within your cap" was judged on the middle estimate even when the top of the range went over, so the label now says how firm the fit is (`capFit()`, property-tested against the planner's own rule).
- Search results landed below the fold, inside a nested scroll box, so they now scroll into view, and long lists for blocks of flats get a filter.
- A table on the insights page hid its key column off-screen.

Each fix came with a test that would have caught it. Several came from looking, not from metrics: there were no users yet to measure.

### Algorithms

**How does the optimiser work, and what's its complexity?**
It enumerates all 2ⁿ subsets of the certificate's recommendations. Exclusive groups mean one heating system and one glazing type. For each subset it computes the cost, cap-counted cost and P(rating ≥ 68.5), then picks the cheapest subset meeting the confidence target. With n ≤ 15 in practice, that's at most 32k subsets, well under 100 ms.

**Why not ILP or a greedy algorithm?**
- Greedy (best points per pound) fails with exclusive groups and with the probability constraint.
- ILP would need a linearised probability constraint and a solver dependency.
- Exhaustive search is exact, easy to test and fast at this n.

A property-based test (fast-check) compares it with brute force on 300 random cases.

**What is the probability model?**
The final rating is modelled as Normal(μ, σ²):
- μ is the current rating plus the sum of each measure's uplift;
- σ² is reassessment variance plus rounding for in-order measures, plus a larger term for measures used out of the certificate's order.

We report 1 − Φ((68.5 − μ)/σ). The threshold 68.5 is used because ratings are rounded to integers.

**Tell me about a bug you found.**
Real data exposed one. For the "best within the cap" plan I'd maximised P(C). When C is far out of reach, P(C) *rewards uncertainty*: a wider spread puts more probability above the line. So the optimiser dropped a cheap, certain loft-insulation step because it made the outcome more predictable. The fix was to maximise the expected rating within the cap. A regression test reproduces the case. It's a nice example of an objective function encoding the wrong incentive.

### Statistics and data science

**How did you calibrate the uncertainty?**
From repeat certificates of the *same unchanged home*: same UPRN, identical recorded features, at least 14 days apart, both under RdSAP 10.

If each rating is the truth plus independent noise of SD σ, the difference between two ratings has SD σ√2. So σ = SD(diff)/√2. I used a robust SD (1.4826 × MAD) because a few certificates have data-entry errors, and bootstrapped a 95% confidence interval. See [DATA_REPORT.md](DATA_REPORT.md) for the numbers.

**You published figures for 100 areas. Why should anyone trust them?**
Small samples are easy to knock off course, so I looked at the odd ones first. Redhill came out at 52% below C, far above its neighbours. The cause was one landlord's survey: 492 homes assessed in a single week. Without bulk surveys it's 34%. So they're left out everywhere, each home counts once, and an area needs 300 homes to get a figure. Homes assessed together tend to be alike, so the margins treat each week in each district as one group instead of assuming every home is independent. Then I compared each area with what its mix of homes would suggest. Type, age and heating explain 64% of the differences, and the page says plainly that the data can't explain the rest. See [DATA_REPORT.md](DATA_REPORT.md) section 8.

**What are the assumptions, and where could they break?**
- Noise independent of the true rating. It may be larger for unusual homes.
- Identical descriptions meaning an unchanged home. Assessors may describe the same wall differently, which *inflates* σ, so the estimate is conservative.
- Normality. Tails could be heavier, so we use a robust estimator.
- Selection bias. Homes reassessed within a year aren't a random sample.

**How did you handle the data volume?**
The bulk file is a 20 GB zip. I read its central directory with an HTTP range request on the last 256 KB, then range-downloaded only the first 400 MB of each recent year. I inflated the deflate stream incrementally and stopped cleanly at the cut. That gave about 0.5 million certificates per year, stored as about 35 MB of Parquet with no addresses.

**How do you know the Python and TypeScript agree?**
Contract tests: both test suites parse the same fixture files and assert the same step uplifts. The measure-code table is a single JSON file that both languages read.

**How do you know the planner is accurate?**
I backtested it against real outcomes. In the register I found homes with two RdSAP 10 certificates where some recommendations disappeared from the second one. That means those measures were installed. I kept only pairs where nothing else recorded changed: 587 of 1,733. The *production* planner forecast each second rating from the first certificate and the installed steps.
- For steps done in the certificate's order (143 homes), the median error was 1 point, and 94% of outcomes fell inside the 90% interval.
- The Brier score for "reaches C" was 0.096, against 0.195 for a constant base-rate forecast.
- The reliability table shows it never over-promised: all 25 homes forecast at 80–95% reached C.

**Why a quarter of the slope, not the fitted best?**
The cross-sectional slope (about −0.5 points of boiler uplift per SAP point) compares *different* homes, so it overstates the within-home effect. On out-of-order heating pairs, mean error was +1.5 with no shift, 0.0 at 0.25 and −1.4 at 0.5. A share of 0.5 had a slightly lower MAE (5.1 against 5.3), but it over-promises. For a compliance tool, a too-high forecast costs a landlord a failed EPC and a fine risk, while a too-low one costs an unnecessary £100 measure. I chose by an asymmetric loss, not raw MAE. I'd also flag that n = 28 is small, so this is a modest, evidence-checked correction.

**What surprised you in the backtest?**
Solar PV. Homes whose only recorded change was the recommended PV gained a median of 14 points, against 6 on the certificate's step (n = 252). I parsed the installed kWp from the raw JSON to test the obvious explanation, bigger systems, and it didn't hold: the median was 2.8 kWp. A regression gives about 3.7 points per kWp plus 5 unexplained points. So I didn't change the model. I surfaced the evidence next to PV and told landlords to ask installers for a predicted rating. Model it only when you can explain it.

**What could bias the backtest?**
Selection: post-works EPCs are often grant-scheme jobs, sometimes lodged by the same assessor, so errors look smaller than for a fresh assessor. Installation is also inferred from recommendations disappearing. I report all-pairs numbers alongside the strict ones so the filter's effect is visible.

### Quality, security and operations

**How is it tested?**
- About 590 Vitest tests: unit, property-based, worker and page tests. One checks that the generated guide pages still match the data, another that every page quoting the backtest matches its results file;
- 115 Playwright tests on desktop and mobile;
- axe WCAG 2.1 AA checks on every page type;
- 79 pytest tests, plus strict mypy;
- a post-deploy smoke test, including the sitemap.

**What did CI catch?**
- A missing import attribute that Node's native ESM loader needs for JSON imports.
- A 33 px horizontal overflow on 360 px screens that only appeared with Linux fonts. I made the test font-independent by forcing a wide font.

**What are the security measures?**
- The token is a Worker secret and never sent to the browser.
- Strict CSP with no inline scripts or styles, enforced by a test.
- Input validation on both client and server.
- A per-IP rate limit.
- An 8-second upstream timeout, with upstream errors mapped to safe messages.
- A test proving that logs contain only the outward postcode ("BS1"), never the full postcode or the token.
- The Cloudflare OAuth grant excludes billing scopes.

**How do you monitor it?**
Structured JSON logs with request IDs, Workers Observability, `/api/health`, and the smoke test after deploys.

**How do you know whether anyone uses it, without tracking people?** (ADR-013)
- Logs on the free plan last 3 days, and the example plan never touched the server, so I added daily counts: a number per day and event name, like `view:/rules/`, `from:linkedin` or `plan`.
- Event names come only from fixed patterns, so a postcode, address or IP address can't end up in one. A referrer is reduced to a label like "linkedin" before it's counted. The beacon respects Global Privacy Control and Do Not Track.
- The counts live in a SQLite-backed Durable Object. The Cloudflare login I'd set up was deliberately deploy-only, so it couldn't create a D1 database or KV namespace. A Durable Object deploys with the Worker, so least privilege stayed intact.
- Counting happens after the response (`waitUntil`), and a failure is only logged. A test proves a broken counter can't break a search.
- Each plan also asks "Was this plan useful?" and counts the Yes or No the same way, so I get a quality signal, not just traffic.
- The trade-off: no unique visitors, and page views are a floor. I chose that over adding an identifier.

**Why did you redesign it, twice?** (ADR-014, ADR-015)
It worked, but it looked like a template, and I said so. The first redesign had character but felt playful, so I pushed for calm and trust. A landlord weighing thousands of pounds decides in seconds whether a tool is credible. So the product itself is now the hero, proof sits beside each claim, every plan links to the official certificate on GOV.UK, and a running total follows you as you adjust the plan. The strict CSP stayed intact, and accessibility tests ran on every page before each release.

**What would you do next?**
1. A custom domain, so the Cache API works and the site looks more trustworthy.
2. Re-run the backtest as the register grows, to firm up the out-of-order correction (only 28 heating pairs today).
3. Portfolio mode and the paid report.
4. Model the new Home Energy Model metrics once reformed EPCs exist.

## STAR stories to prepare

1. **Ambiguity:** choosing a product from 12 ideas with a weighted scorecard, and killing the first favourite (visa sponsors) when research showed more than ten competitors.
2. **Data-driven correction:** the P(C) objective bug found with real certificates.
3. **Validating a model against reality:** the before/after backtest. Choosing the correction by asymmetric loss rather than the best MAE. Declining to "fix" solar PV until the cause is understood.
4. **Engineering under constraints:** a 20 GB dataset handled with range requests and streaming on a laptop, at £0.
5. **Quality:** CI catching platform-dependent failures, and making tests deterministic.
