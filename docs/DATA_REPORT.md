# Data report: what the EPC register tells us

*Generated 20 December 2026 from the Energy Performance of Buildings Register (OGL v3.0); gas boiler figure added 23 December 2026. Reproduce it with the commands at the end. No addresses, UPRNs or full postcodes appear in any published output.*

## Data

| Item | Value |
|---|---|
| Source | GOV.UK "Get energy performance of buildings data", bulk domestic JSON (20.6 GB zip, one JSON-lines file per year, regenerated monthly) |
| Sample | First 400 MB (compressed) of `certificates-2025.json` and of `certificates-2026.json`, fetched with HTTP range requests (about 34% of each year's file) |
| Certificates parsed | **1,126,300** (0 skipped) |
| Recommendation steps | about 2.4 million |
| Today's methodology (SAP ≥ 10 / RdSAP 10) | 72.7% of the sample |
| Private rentals | 212,579, of which **161,499** are on today's methodology |

**Sampling caveat.** This is a prefix of each year's file, not a designed random sample. The record order inside the file isn't documented, so treat shares as indicative.

**How the data is read.**
1. The zip's central directory is read from the last 256 KB of the file.
2. Each year's deflate stream is range-downloaded from its local header offset.
3. The stream is inflated incrementally and parsed line by line, stopping cleanly at the cut.
4. Each document is parsed by `pathtoc.epc.parse_certificate`, the Python twin of `web/src/core/epc.ts` (the two are kept identical by contract tests).
5. The result is written to Parquet: 35 MB for 559k certificates.

## 1. How many private rentals are below C?

**36.1%** of private rentals assessed under RdSAP 10 in the sample are below band C (rating under 69).

**Homes with a gas boiler aren't shut out of C.** Of the 116,923 rentals with a mains gas boiler, **67.4%** are already at C or above on today's rating. [Section 7](#7-homes-with-a-gas-boiler) has the detail.

## 2. Reassessment variability: how reliable is one EPC?

**Method.** Find pairs of consecutive certificates for the same UPRN that meet all of these:
- lodged at least 14 days apart;
- both under RdSAP 10;
- floor area within ±5%;
- identical recorded features (walls, roof, floor, windows, main heating, controls, hot water, lighting, secondary heating, dwelling type);
- and, in the strict version, **identical recommendation lists**.

The last condition matters. A new boiler is still described as "Boiler and radiators, mains gas", and solar PV isn't described at all. Their *recommendations* disappear once installed, though.

| Pair definition | Pairs | Mean change | SD of change | Implied σ per assessment | Changed band |
|---|---|---|---|---|---|
| Same features only | 799 | +6.6 | 8.2 | robust: 3.1 | 51% |
| **Same features and same recommendations** | **404** | **+1.1** | **4.4** | **3.1** (SD/√2) | **16%** |

**Interpretation.**
- The features-only definition is contaminated by unrecorded improvements. Its mean change of +6.6 is far from 0. The strict definition brings the mean to +1.1.
- In the strict pairs, **62% have exactly the same rating**. A mixture model attributes about 58% to exact re-lodgements of the same survey data, which aren't independent assessments.
- Non-identical strict pairs vary widely (SD 6.8, mean +3.0), so some still hide real changes.
- The register can't isolate pure assessor noise. Biases in both directions remain: re-lodgements shrink the spread, and hidden improvements inflate it. Both estimates land near **3 points**.

**Decision.** Keep σ = 3 in the planner, labelled as "checked against 404 repeat EPCs". **1 in 6** apparently unchanged homes changed band on their next EPC, and 18% moved 3 or more points. That's the evidence behind recommending a margin above 69.

**Methodology shift.** No old-to-new (SAP 9.94 → RdSAP 10) pairs met the strict definition, because feature wording changed between methodologies. The size of the shift is still unmeasured, and the planner warns about it in words.

## 3. What each measure adds

The step uplift is (rating after this step) − (rating before it), taken from RdSAP 10 certificates. Values are the median with the 25th–75th percentile in brackets; n counts recommendation steps.

| Measure | n | Uplift | Slope vs starting rating | Median indicative cost (mid) |
|---|---|---|---|---|
| Solar PV | 475,428 | +5 (4–6) | −0.00 | £9,000 |
| Floor insulation | 434,590 | +2 (1–2) | −0.06 | £7,500 |
| Solid wall insulation | 188,556 | +6 (4–8) | −0.25 | £9,250 |
| Cavity wall insulation | 108,842 | +4 (2–5) | −0.12 | £1,200 |
| Low-energy lighting | 84,889 | +1 (1–1) | −0.00 | £228 |
| Loft insulation | 54,334 | +2 (1–2) | −0.06 | £1,050 |
| Heating controls | 53,158 | +1 (1–2) | −0.07 | £235 |
| Condensing boiler | 45,795 | +4 (3–7) | **−0.54** | £2,850 |
| Storage heaters (HHR) | 44,701 | +8 (4–12) | **−0.52** | £1,800 |
| Double glazing | 37,299 | +2 (1–3) | −0.04 | £5,250 |
| Heat pump | 3,981 | +13 (9–19) | **−0.50** | £17,500 |

**Diminishing returns.** Across homes, heating upgrades add about half a point less for every point the home already scores. Fabric measures lose much less. So treating out-of-order steps additively is *cautious* for heating measures: a skipped earlier step means a lower starting rating, and the heating gain is larger. Comparing different homes overstates the effect within one home, though. Section 5 tests how much of it to apply.

**Used in the planner.** `pathtoc study` writes these slopes to `web/src/core/uplift-slopes.json`. Measures need at least 300 steps, and slopes are clamped to [−0.9, 0]. A step used out of the certificate's order is shifted by a share of its slope; section 5 sets that share.

**Costs.** RdSAP 10's indicative costs are much higher than older certificates' (solar PV about £9,000; floor insulation about £7,500). Market quotes for PV are often lower. The planner always prefers the landlord's own quotes.

## 4. Simulation: running the production planner over 20,000 real rentals

Input: 20,000 randomly sampled private rentals below C on RdSAP 10 certificates, with addresses removed. The planner is the exact production TypeScript core (`web/scripts/simulate.ts`, bundled with esbuild), at an 80% confidence target. It took about 0.01 ms per plan. Figures are for the current model, with the diminishing-returns shift from section 5. The previous, purely additive model gave 52.3% within the cap.

| Outcome | Share |
|---|---|
| Likely route to C within the £10,000 cap | **52.9%** |
| Likely route to C, but over the cap | 29.9% |
| Unlikely even with all recommended measures | 17.2% |

| Property type | n | Within the cap |
|---|---|---|
| Flat | 6,681 | 56% |
| Maisonette | 754 | 56% |
| House | 11,455 | 52% |
| Bungalow | 1,088 | 35% |

- **Shortfall:** the median rental is 6 points short of C; the 75th percentile is 11.
- **Cheapest plan cost** (where C is reachable at 80%), at EPC indicative prices: median **£9,340**, interquartile range £9,025–£12,590. Many cheapest plans rely on solar PV, priced at about £9,000 on RdSAP 10 certificates, so the real-world median is likely lower. For comparison, the government's impact assessment estimates an average of £5,400 *after* the cap.
- **Measures in the cheapest plans:**

| Measure | Share of cheapest plans |
|---|---|
| Solar PV | 43% |
| Solid wall insulation | 35% |
| Floor insulation | 21% |
| Cavity wall insulation | 16% |
| Storage heaters | 16% |
| Flat roof insulation | 10% |
| Heating controls | 8% |
| Condensing boiler | 7% |
| Loft insulation | 6% |

## 5. Backtest: does the planner predict the next EPC?

**Question.** If a landlord does exactly the steps the planner chose, does their next EPC land where the planner said?

**Method.** Find homes with two RdSAP 10 certificates where the second one's recommendations are a strict subset of the first one's. The recommendations that disappeared are taken as the works done in between. Both certificates must have the same UPRN and dwelling type, floor areas within ±5%, and lodgement dates at least 14 days apart.

The production planner (`forecastWorks` in `web/src/core/plan.ts`, run by `web/scripts/backtest.ts`) forecasts the second rating from the first certificate and the installed steps. Each forecast is scored against the rating the next EPC actually gave.

| Pairs | Count |
|---|---|
| Before/after pairs found | 1,733 |
| **Strict**: no recorded feature changed except those the works touch | 668 |
| … and each installed measure that has a recorded feature changed it (for example, the walls description after cavity wall insulation) | **587** |

**Results on the 587 strict pairs.** Error means actual minus forecast, so a positive error means the planner was cautious.

| Works done | Homes | Mean error | Median absolute error | Inside the planner's 90% range |
|---|---|---|---|---|
| The certificate's first steps, in order | 143 | +0.5 | **1 point** | **94%** |
| Out of order, including a heating upgrade | 28 | 0.0 | 2.9 | 82% |
| Out of order, other measures (no heating, no solar PV) | 70 | +1.4 | 1 | 87% |
| Solar PV only | 252 | **+7.8** | 8 | 35% |

**Calibration of the chance of reaching C** (in-order pairs, n = 143):

| Planner's chance of C | Homes | Average forecast | Actually reached C |
|---|---|---|---|
| Under 20% | 29 | 3% | 17% |
| 20–50% | 13 | 35% | 46% |
| 50–80% | 33 | 67% | 79% |
| 80–95% | 25 | 89% | **100%** |
| 95% or more | 43 | 99% | 100% |

- The Brier score is 0.096, against 0.195 for always forecasting the base rate (a skill score of 0.51).
- The planner never over-promised. In every band, at least as many homes reached C as it forecast.
- Its default plans target an 80% chance, and all 25 homes in the 80–95% band reached C.
- The errors are heavy-tailed: 65% were within 1 point, but a few homes gained far more than forecast (probably unrecorded extra works). A normal distribution with σ = 3 is therefore too wide in the middle and too narrow in the upper tail. It is kept because it errs on the cautious side where it matters, below the forecast.

**Diminishing returns, tested.** Section 3's slopes compare different homes, so they may overstate what skipping a step does within one home. The backtest compared shares of the slope on out-of-order heating upgrades:

| Share of slope applied | Mean error | Mean absolute error |
|---|---|---|
| 0 (purely additive, the old model) | +1.5 | 6.0 |
| **0.25 (adopted)** | **0.0** | **5.3** |
| 0.5 | −1.4 | 5.1 |
| 1 (full slope) | −4.1 | 6.7 |

- 0.5 has the lowest absolute error, but it over-promises on average.
- For a compliance tool, a forecast that is too high is the costly mistake, so the planner uses 0.25. That share is unbiased and gets most of the improvement.
- The shift is uncertain, so its own size is added as extra standard deviation.
- The heating group is small (28 homes), so treat this as a modest, evidence-checked correction, not a precise estimate.

**Solar PV gains more than the certificate says.** Take the 252 homes where the only recorded change was the recommended solar PV:
- the certificate's PV step gave a median of **+6** points;
- the next EPC gave a median of **+14**.

The cause isn't size alone:
- the 131 second certificates that record the system's peak power show a median of just **2.8 kWp**;
- 26% recorded a battery;
- a straight line through those 131 homes gives about 3.7 points per kWp *plus* 5 points not explained by size.

Likely contributors are batteries, the real system's orientation and pitch (the certificate's estimate uses defaults) and unrecorded changes.

The planner keeps the certificate's figure, which is the cautious choice. Each PV line now shows this evidence, so landlords know to ask installers for a predicted rating.

**Caveats.**
- **Selection.** Homes that get a new EPC soon after works are often grant-scheme jobs with pre- and post-install assessments, sometimes by the same assessor. Same-assessor re-lodgements make errors look smaller than a fresh assessment would.
- **What was installed** is inferred from recommendations disappearing. A boiler swap or a PV system's size isn't visible in the feature descriptions.
- **Out-of-order groups are small** (28 heating pairs).

## 6. By property type (the guides)

Private rentals on RdSAP 10 are grouped by property type and construction era (`pathtoc.guides`). The planner results come from the simulation in section 4.

| Type | Rentals | Below C | Below-C homes with a likely route within the cap | Median cheapest likely cost |
|---|---|---|---|---|
| Terraced house | 50,122 | 38% | 58% | £9,340 |
| Semi-detached house | 22,466 | 46% | 51% | £9,340 |
| Detached house | 7,518 | 51% | **31%** | £12,590 |
| Flat | 69,951 | 28% | 56% | £8,790 |
| Maisonette | 5,994 | 35% | 56% | £9,340 |
| Bungalow | 5,369 | 59% | 35% | £10,500 |

- **Age dominates.** 58% of terraced rentals built before 1900 are below C, against 9% of those built since 1991. For detached houses the figures are 89% and 19%.
- **Detached houses are the hardest type to bring to C within the cap.** The old combined "house" figure (52%) hid this.
- **Routes differ by type.**
  - Houses' cheapest routes lean on solar PV: it appears in 55–71% of their cheapest plans.
  - Flats' cheapest routes lean on solid wall insulation (45%) and high heat retention storage heaters (43%).

**Publication rule.** Aggregates are published only with at least 100 homes (profile) or 50 simulated homes (simulation).

These numbers feed the `/guides/` pages, generated by `web/scripts/build-guides.ts`. `web/tests/guides.test.ts` fails if the committed pages drift from the data.

## 7. Homes with a gas boiler

**Method.** Private rentals on RdSAP 10 whose main heating includes a boiler on mains gas, alone or beside another system (`pathtoc.gas_boilers`). The planner results come from the 13,135 such homes in the simulation's 20,000 (section 4). Homes in the simulation have at least one recommendation; 93 of the 38,070 below C have none.

| | Mains gas boiler | Other heating |
|---|---|---|
| Rentals | 116,923 (72%) | 44,576 |
| At C or above | **67%** | 55% |
| Flats | 79% | 64% |
| Maisonettes | 73% | 36% |
| Terraced houses | 64% | 27% |
| Detached houses | 60% | 19% |
| Semi-detached houses | 58% | 20% |
| Bungalows | 51% | 22% |

- **Of those below C, 59% have a likely route within the cap**, 30% only over it, and 11% none. So 87% of all rentals with a gas boiler are at C already or could likely get there within the cap.
- **93% of the cheapest plans keep the boiler.** A new one is in 7% of them, and heat pumps are almost never on these certificates. 47% of the plans need just one measure.
- **The gap is small.** The median shortfall is 4 points, and 61% of those below C are within 5.
- **Age matters more than property type.** 52% of gas-heated rentals built before 1900 are at C or above, against 96% of those built since 1991.
- **Oil and LPG boilers do much worse:** 14% of 3,424 rentals and 6% of 788 are at C or above.

**Why gas does well.** Today's rating is based on running costs, and gas costs less per unit than electricity. The heating rating on new-style EPCs won't favour it: a home heated only by gas can't get a C there ([REGULATIONS.md](REGULATIONS.md)).

"Other heating" mixes very different systems, from storage heaters to heat pumps, so the comparison shows that gas isn't the obstacle today. It doesn't say which heating is best.

These numbers feed `/guides/gas-boiler/` (`web/scripts/gas-guide.ts`). `web/tests/gas-guide.test.ts` fails if the page drifts from the data, or if a claim made in words ("two in three", "in every property type") stops being true.

## 8. Local figures

The share of private rentals below C in each postcode area: the letters a postcode starts with, such as BS for Bristol. They feed `/insights/areas/`.

**Method** (`pathtoc.areas`, then `web/scripts/simulate-areas.ts`). The base is the 161,499 private rentals on RdSAP 10 in section 1, with three groups left out, because small local samples are easier to knock off course:

| Left out | Certificates | Why |
|---|---|---|
| Bulk stock surveys (transaction type 14) | 3,638 | One landlord's homes, assessed together. One survey of 492 homes in a single week moved Redhill's share by 18 points |
| Earlier certificates for the same home | 536 | Each home counts once, by its latest. Certificates count as one home when the property number, type and floor area (within 10%) all match |
| New-build certificates from before 15 June 2025 | 112 | Every home is then from the same period, June 2025 to November 2026 |

That leaves **157,213 rentals, 35.8% below C** (36.1% before). An area is published with at least 300 rentals: 100 of the 105 qualify. The rest are EC (279), WC (225), HG (222), LD (111) and TD (17).

**The range is wide.**

| | Ten highest | Ten lowest |
|---|---|---|
| Areas | CA 56%, TR 55%, LL 53%, HR 52%, LA 51%, DT 51%, SY 51%, SA 49%, DE 48%, IP 48% | SL 23%, NE 24%, E 25%, SE 25%, SW 26%, L 26%, TF 27%, N 27%, DH 28%, W 28% |
| Below C | 51% | 26% |
| Flats and maisonettes | 28% | 72% |
| Built before 1930 | 45% | 39% |
| Gas boiler | 64% | 69% |
| Of those below C, likely to reach it within the cap | 39% | 61% |

- **Where more rentals are below C, fewer can get there within the cap.** Across the 100 areas, the correlation is −0.60. It runs from 75% in Sutton (SM) to 26% in Hereford (HR).
- **The homes explain nearly two-thirds of it.** Each home is given the national share below C for its type, age and heating (gas boiler or not). An area's average of those is what its mix of homes would suggest, and it explains 64% of the variation between areas (R²).
- **The rest is local.** Southend (SS, +9.9 points) and Birmingham (B, +8.8) are furthest above what their homes suggest. Durham (DH, −10.5), Newcastle (NE, −8.5) and Liverpool (L, −8.2) are furthest below. This data can't say why.

**Margins.** Homes assessed together tend to be alike, so the 95% margin treats each week in each postcode district as one group (a cluster-robust standard error). It runs from ±1.5 to ±5.9 points.

**Checks.**
- The sample is a file prefix, but it doesn't look skewed by area: the mix of areas in the first and last thirds of each year's slice correlates at more than 0.99.
- Each area's 2025 and 2026 figures correlate at 0.89, with a median gap of 2.8 points.
- The pattern fits the government's [council figures for all homes](https://www.gov.uk/government/statistics/energy-performance-of-new-and-existing-dwellings-in-england-and-wales-annual-2026), where Tower Hamlets, Knowsley and Salford have the highest shares at C or above.

**What they don't show.** These are homes that needed a new certificate, and some got one because they'd just been improved. The [English Housing Survey](https://www.gov.uk/government/statistics/chapters-for-english-housing-survey-2024-to-2025-headline-findings-on-housing-quality-and-energy-efficiency/chapter-2-energy-efficiency) puts about half of all England's private rentals below C in 2024, so use these figures to compare areas, not to count every rental.

The page and its CSV are generated by `web/scripts/build-areas.ts`. `web/tests/areas-page.test.ts` fails if they drift from the data, or if a claim made in words stops being true.

## Limitations

- The sample is a file prefix, not a random sample.
- Tenure is as recorded by the assessor.
- Indicative costs aren't quotes.
- The analysis covers today's EER only; the Home Energy Model metrics aren't on EPCs yet.
- The repeat-pair analysis can't fully separate assessor noise from re-lodgements and hidden changes.

## Reproduce

```powershell
. .\scripts\env.ps1
node pipeline\scripts\zip_index.mjs | Out-File -Encoding utf8 data\raw\bulk-index.json
pathtoc sample 2026 --megabytes 400; pathtoc sample 2025 --megabytes 400
pathtoc build 2026; pathtoc build 2025
pathtoc study      # also writes web/src/core/uplift-slopes.json
pathtoc pairs      # before/after pairs for the backtest
python -m pathtoc.pairs_detail
cd web
npx esbuild scripts/simulate.ts --bundle --platform=node --format=esm --outfile=../.cache/simulate.mjs
node ../.cache/simulate.mjs ../data/study/rental-snapshots.json ../data/study/simulation.json
npx esbuild scripts/backtest.ts --bundle --platform=node --format=esm --outfile=../.cache/backtest.mjs
node ../.cache/backtest.mjs ../data/study/backtest-pairs.json ../data/study/backtest.json src/core/evidence.json
npx esbuild scripts/build-guides.ts --bundle --platform=node --format=esm --outfile=../.cache/build-guides.mjs
node ../.cache/build-guides.mjs ../data/study guides
npx esbuild scripts/simulate-areas.ts --bundle --platform=node --format=esm --outfile=../.cache/simulate-areas.mjs
node ../.cache/simulate-areas.mjs ../data/study/area-snapshots.json ../data/study/area-plans.json
npx esbuild scripts/build-areas.ts --bundle --platform=node --format=esm --outfile=../.cache/build-areas.mjs
node ../.cache/build-areas.mjs ../data/study .
```

The backtest also rewrites `web/src/core/evidence.json`, `build-guides` rewrites `web/guides/`, and `build-areas` rewrites `web/insights/areas/` and its CSV. All of them hold numbers the site quotes, so review their diffs before committing.

This needs an EPC API token in `.secrets/epc_api_token.txt`. The downloads total about 800 MB, and the build and study steps take about 8 minutes on a laptop.
