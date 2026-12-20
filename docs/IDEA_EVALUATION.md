# Idea evaluation and decision

*20 December 2026. Written by Claude (AI) acting as founder and product manager. The owner asked for the idea to be chosen independently.*

## Constraints that shaped the choice

- **£0 budget.** Free tiers only. Card verification is acceptable; spending is not.
- **Revenue and CV value weighted equally.** Any real income counts as success, even £10.
- **Owner profile.** UK-based graduate (BSc Software Engineering, MSc Data Science) on a Graduate visa, so self-employment is allowed. Targeting UK software engineering and data science roles. Strongest in Python data work and JavaScript web development.
- **Minimal ongoing involvement.** About one hour a week of posting, plus a few hours learning the codebase.
- No Arabic-language focus (owner's request).

## Method

Each idea is scored 1–5 on six weighted criteria:

| Criterion | Weight | What a 5 means |
|---|---|---|
| Commercial potential | 25% | Identifiable people with money and a pressing reason to pay |
| CV value (UK SWE/DS) | 25% | Shows engineering *and* data skills employers test for |
| Differentiation | 15% | A clear gap that existing products leave open |
| Feasibility at £0 | 15% | Buildable and maintainable with free tiers and ~1 h/week of owner time |
| Operating cost | 10% | Runs indefinitely on free infrastructure with no surprise bills |
| Founder fit | 10% | The owner can credibly explain and defend it in interviews |

Ideas 1, 2 and 4 were researched with live web searches today. The others are desk assessments from prior knowledge, marked † below. They were not re-verified, because none came close enough to the winner to change the decision.

## The twelve ideas

| # | Idea | Comm. | CV | Diff. | Feas. | Cost | Fit | **Score** |
|---|---|---|---|---|---|---|---|---|
| 1 | **Path to C**: EPC band-C planner for landlords | 4 | 5 | 3 | 4 | 5 | 4 | **4.20** |
| 2 | UK visa-sponsor intelligence platform | 3 | 4 | 1 | 4 | 5 | 5 | 3.50 |
| 3 | Statistics toolkit for LLM evaluations † | 1 | 5 | 3 | 5 | 5 | 5 | 3.70 |
| 4 | Bayesian flaky-test detector (GitHub Action) | 1 | 4 | 2 | 4 | 5 | 2 | 2.85 |
| 5 | Browser strategy game with an RL-trained opponent † | 2 | 3 | 3 | 3 | 5 | 1 | 2.75 |
| 6 | Shopify inventory-forecasting app † | 4 | 4 | 1 | 2 | 3 | 2 | 2.95 |
| 7 | In-browser SQL/pandas interview practice † | 3 | 3 | 1 | 3 | 5 | 3 | 2.90 |
| 8 | NHS dentist availability alerts † | 2 | 3 | 3 | 2 | 5 | 3 | 2.80 |
| 9 | Public-tender matching for SMEs † | 3 | 4 | 1 | 3 | 4 | 2 | 2.95 |
| 10 | Octopus Agile price forecaster † | 2 | 4 | 2 | 4 | 5 | 2 | 3.10 |
| 11 | Daily data-guessing puzzle game † | 2 | 2 | 2 | 5 | 5 | 3 | 2.85 |
| 12 | Companies House risk-signal checker † | 2 | 4 | 3 | 2 | 4 | 2 | 2.85 |

### Notes on each idea

1. **Path to C.** From 1 October 2030, privately rented homes in England and Wales must reach EPC band C. The government confirmed this in January 2026, with a £10,000 per-property spending cap and fines of up to £30,000. Estimates of rentals below C range from 2.5 to 2.9 million. The government puts the average upgrade cost at £6,100–£6,800. Existing tools leave a gap:
   - August's calculator is generic: it asks only for bedrooms and current band.
   - Kamma's Retrofit Explorer is property-specific but limited to NRLA members, and it refers users to installers.
   - Cotality and Domna sell to portfolio businesses.

   Nothing free and independent works from a landlord's *actual* certificate. The data is open (GOV.UK EPC API and bulk files), so the product can rest on real data science rather than rules of thumb. Full rationale below.
2. **Visa-sponsor intelligence.** The audience is large and motivated: 162,881 Graduate-route grants in the year to September 2026, and the owner is one of them. But the space is saturated: Tarve, Hunt UK Visa Sponsors, SkilledJobs, SponsorMap, Work Visa Sponsors, UK Visa Jobs, VisaPath, UKVisaInfo and ILR Tracker all serve it, and several already check salaries against the rules for each job. Any feature that drifts into individual immigration advice is also a criminal offence without OISC regulation.
3. **LLM-evaluation statistics.** It fits the owner's dissertation (power analysis, benchmark design) perfectly and would impress AI and data science interviewers. But there's almost no route to revenue, and established evaluation tools are adding basic statistics. It's the runner-up, and a good open-source side project later.
4. **Flaky-test detector.** Trunk is free for public repositories, Mergify and BuildPulse already detect flaky tests, and `flakeradar` exists on PyPI. Revenue is unlikely and the owner has no CI background.
5. **RL strategy game.** Success depends on a hit, and reinforcement learning is hard to defend in interviews without an RL background.
6. **Shopify app.** Merchants pay, but well-funded competitors dominate, and app review, merchant support and an always-on backend conflict with minimal involvement.
7. **Interview-practice site.** Hosting would be free, but DataLemur, StrataScratch and LeetCode dominate, and writing problem content is the real work.
8. **NHS dentist alerts.** The pain is real, but practices' "accepting new patients" flags are self-reported and often stale. Alerts built on them would mislead people.
9. **Tender matching.** Stotles, Tussell and BidStats already serve this market with funding and sales teams.
10. **Agile price forecaster.** Agile Predict and community tools exist, and donations would be the only revenue.
11. **Puzzle game.** Quick to build, but the genre is crowded and it shows little that employers test for.
12. **Company risk checker.** Labelling named companies as risky exposes a solo founder to defamation claims.

## Decision: build Path to C

**What it is.** Path to C is a free, independent web app for small landlords in England and Wales. A landlord finds their property's EPC by postcode and gets the cheapest *realistic* combination of upgrades to reach band C. Each plan shows cost ranges, the probability that it actually reaches C, the £10,000 cap and exemptions, and the grants worth checking. A paid report and portfolio mode (£9–£29) clear the revenue bar without putting anything people need behind a paywall.

**Why this one**

- **Dated, legally binding need.** The deadline is 1 October 2030, millions of homes are affected, and the average bill runs to thousands of pounds. A £9 report that avoids one unnecessary measure pays for itself many times over.
- **Clear gap.** Generic calculators, a members-only tool and enterprise software leave most of the roughly 2.3 million landlords without a free, property-specific, independent planner.
- **Real data science, not an API wrapper.** Each EPC lists the assessor software's recommended measures. Across millions of certificates, these let the model learn how many SAP points each measure adds for a given kind of home, with uncertainty. The planner then solves a constrained optimisation problem over those estimates.
- **Runs for £0.** Models ship as small static files, the optimiser runs in the browser, and a Cloudflare Worker proxies the EPC API. No database bill and no servers to babysit.
- **Owner fit.** The owner's MSc work on UK private renting data leads straight into this, and Bristol has a strong energy and proptech scene. In interviews, the project stands on Python data engineering, statistical modelling with honest evaluation, and a production TypeScript web app.

**Risks and mitigations**

| Risk | Mitigation |
|---|---|
| A future government delays or scraps the 2030 rule, as happened in September 2023 | Content and plans also cover bill savings and green-mortgage benefits. Every regulatory claim carries a source and a "last checked" date. |
| EPCs move to the new Home Energy Model metrics | The model is built on current RdSAP certificates and labelled as such. Rules live in one module that can be swapped. Explainer content covers the transition. |
| Estimates are wrong and a landlord overspends | Show ranges and probabilities, never a single number. Prominently recommend a fresh EPC from an accredited assessor (about £60–£120) before spending. No installer kickbacks, so no incentive to oversell. |
| EPC API access depends on a GOV.UK One Login token | Manual-entry mode works without the API. The token is a free account the owner creates once. |
| Distribution: landlords aren't early adopters | SEO pages built on original data insights, plus landlord communities (r/uklandlords, Property118) and the owner's weekly LinkedIn posts. |

**Pivot triggers.** Fewer than 50 plans a week after eight weeks of active distribution means rethinking positioning (for example, letting agents offering it to their landlords). If EPC data access is withdrawn, fall back to manual mode as a calculator.

## Sources

- Government response on privately rented homes, January 2026: <https://assets.publishing.service.gov.uk/media/69722b193f2908a349040547/prs-homes-energy-performance-government-response.pdf>
- Impact assessment: <https://www.gov.uk/government/consultations/improving-the-energy-performance-of-privately-rented-homes-2025-update/outcome/improving-the-energy-performance-of-privately-rented-homes-impact-assessment-html>
- NRLA on the £10,000 cap: <https://www.nrla.org.uk/news/epc-c-government-cuts-landlord-spending-cap>
- Osborne Clarke summary: <https://www.osborneclarke.com/insights/government-reforms-energy-performance-buildings-regime-and-raises-minimum-energy>
- Hamptons on fines: <https://www.hamptons.co.uk/guides/landlords/epc-regulations-for-landlords-new-rules>
- Competitors: August <https://www.augustapp.com/calculators/epc-improvements-epc-calculator>, Kamma via NRLA <https://www.nrla.org.uk/services/kamma-climate>, Cotality <https://www.cotality.com/uk/solutions/epc-c-by-2030>
- EPC data service and licensing: <https://get-energy-performance-data.communities.gov.uk/>, <https://get-energy-performance-data.communities.gov.uk/guidance/licensing-restrictions>
- Visa-sponsor market: <https://tarve.co.uk/blog/uk-visa-sponsorship-job-sites-compared-2026>, <https://ukvisainfo.co.uk/tools/sponsor-search>, <https://www.gov.uk/government/statistics/immigration-system-statistics-year-ending-september-2026/why-do-people-come-to-the-uk-study>
- OISC guidance: <https://www.gov.uk/government/publications/guidance-for-the-community-and-voluntary-sector/three-step-guide-to-regulation>
- Flaky-test tools: <https://trunk.io/blog/trunk-flaky-tests-is-out-of-beta>, <https://www.harness.io/blog/flaky-test-tooling-landscape-2026>
