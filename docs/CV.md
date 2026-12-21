# CV, LinkedIn and GitHub wording

These are worded to be **accurate**. The project was built with an AI coding agent under your direction. Claim hands-on work only once you've done it (see the guided changes in [WALKTHROUGH.md](WALKTHROUGH.md)).

## CV project entry (matches your CV's format)

**Path to C: EPC band C planner for landlords** · 2026
*Independent product, live* · TypeScript, Cloudflare Workers, Python, pandas/Parquet, Playwright

- Launched a free, independent web app that reads a rental's EPC from the government register and finds the cheapest set of upgrades likely to reach band C before the 2029 cut-off. I owned the product direction and constraints, and built it with an AI coding agent. It runs at £0 a month on Cloudflare's free tier.
- Analysed 1.1 million 2025–26 energy certificates. I sampled a 20 GB government bulk file with HTTP range requests and streaming decompression into Parquet. The analysis showed that 36% of private rentals are below C, and that about half of those could reach C within the £10,000 cost cap.
- Checked planning uncertainty against 404 repeat assessments of unchanged homes. That gave about 3 SAP points of noise per assessment, with 1 in 6 homes changing band. I built this into a probabilistic optimiser that enumerates every combination of measures and returns the cheapest plan meeting a chosen chance of reaching C.
- Backtested the production model against 587 real before/after EPCs: a median error of 1 SAP point, 94% of outcomes inside the 90% interval, and a Brier score of 0.096 against a 0.195 baseline. I used the backtest to choose an out-of-order correction by asymmetric loss, and it uncovered that real solar PV installs gain more than twice the certificate's estimate.
- Shipped with over 350 automated tests: unit, property-based, cross-language contract, Playwright end-to-end, and axe WCAG 2.1 AA. CI caught and fixed two platform-specific bugs. Hardening includes a strict CSP and privacy-preserving logs, and no user data is stored. The main content pages score 100 in all four Lighthouse categories on mobile (performance, accessibility, best practices, SEO). Data-generated guide pages and a sitemap support search traffic.

**After you complete the guided changes, you can add:** "Implemented a shareable-plan feature and a new analysis of below-C rates by property age."

## Shorter version (one bullet)

- Built Path to C, a live EPC band C planner for UK landlords (TypeScript, Cloudflare Workers, Python), using an AI coding agent under my product direction. It analyses 1.1 million government energy certificates and was backtested against 587 real before/after EPCs (median error 1 SAP point). It has over 350 automated tests, including accessibility checks.

## LinkedIn "Projects" entry

> **Path to C**
>
> A free, independent planner that helps landlords in England and Wales reach EPC band C before the rules tighten. It reads a property's real certificate, finds the cheapest combination of upgrades that is likely to work, and handles the £10,000 cost cap and exemptions.
>
> Under the hood:
> - a TypeScript core shared by a Cloudflare Worker and a Preact front end;
> - a Python data pipeline over 1.1 million certificates;
> - uncertainty checked against repeat assessments, and forecasts backtested against 587 real before/after EPCs (median error 1 point);
> - over 350 automated tests.
>
> I set the product direction and constraints and built it with an AI coding agent. Methodology and code are public.
>
> Live: https://path-to-c.path-to-c-web.workers.dev · Code: https://github.com/fahmi-alshahabi/path-to-c

## GitHub pinned repository description

> The cheapest realistic route to EPC band C for UK landlords. TypeScript/Cloudflare Workers planner and Python analysis of 1.1M EPCs, £0 to run.

## What to say if asked "how much did you write yourself?"

> "I used an AI coding agent as my engineering partner. I set the goals, the constraints and the product decisions, then worked through the whole codebase until I could explain and change any part of it. I implemented [the share link and the age-band analysis] myself. Ask me about anything: the optimiser, the uncertainty model, or how we handled a 20 GB dataset on a laptop."
