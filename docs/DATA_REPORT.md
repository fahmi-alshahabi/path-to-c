# Data report: what the EPC register tells us

*Generated 20 December 2026 from the Energy Performance of Buildings Register (OGL v3.0). Reproduce it with the commands at the end. No addresses, UPRNs or full postcodes appear in any published output.*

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

**Diminishing returns.** Heating upgrades lose about half a point of uplift for every point the home already scores. Fabric measures lose much less. This confirms that treating out-of-order steps additively is *conservative* for heating measures: a skipped earlier step means a lower starting rating, so the heating gain is larger.

**Next step.** Use these slopes to shift out-of-sequence uplifts, not just widen their uncertainty.

**Costs.** RdSAP 10's indicative costs are much higher than older certificates' (solar PV about £9,000; floor insulation about £7,500). Market quotes for PV are often lower. The planner always prefers the landlord's own quotes.

## 4. Simulation: running the production planner over 20,000 real rentals

Input: 20,000 randomly sampled private rentals below C on RdSAP 10 certificates, with addresses removed. The planner is the exact production TypeScript core (`web/scripts/simulate.ts`, bundled with esbuild), at an 80% confidence target. It took about 0.01 ms per plan.

| Outcome | Share |
|---|---|
| Likely route to C within the £10,000 cap | **52.3%** |
| Likely route to C, but over the cap | 30.5% |
| Unlikely even with all recommended measures | 17.2% |

| Property type | n | Within the cap |
|---|---|---|
| Flat | 6,681 | 56% |
| Maisonette | 754 | 56% |
| House | 11,455 | 52% |
| Bungalow | 1,088 | 35% |

- **Shortfall:** the median rental is 6 points short of C; the 75th percentile is 11.
- **Cheapest plan cost** (where C is reachable at 80%), at EPC indicative prices: median **£9,340**, interquartile range £9,090–£13,140. Many cheapest plans rely on solar PV, priced at about £9,000 on RdSAP 10 certificates, so the real-world median is likely lower. For comparison, the government's impact assessment estimates an average of £5,400 *after* the cap.
- **Measures in the cheapest plans:**

| Measure | Share of cheapest plans |
|---|---|
| Solar PV | 43% |
| Solid wall insulation | 36% |
| Floor insulation | 22% |
| Cavity wall insulation | 17% |
| Storage heaters | 15% |
| Flat roof insulation | 10% |
| Heating controls | 8% |
| Condensing boiler | 7% |
| Loft insulation | 7% |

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
pathtoc study
python -m pathtoc.pairs_detail
cd web; npx esbuild scripts/simulate.ts --bundle --platform=node --format=esm --outfile=../.cache/simulate.mjs
node ../.cache/simulate.mjs ../data/study/rental-snapshots.json ../data/study/simulation.json
```

This needs an EPC API token in `.secrets/epc_api_token.txt`. The downloads total about 800 MB, and the build and study steps take about 8 minutes on a laptop.
