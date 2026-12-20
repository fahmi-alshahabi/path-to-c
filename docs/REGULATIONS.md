# The rules Path to C implements

*Source: DESNZ, "Improving the energy performance of privately rented homes: government response" (January 2026). Last checked 20 December 2026. The changes still need Parliamentary approval. The statutory instrument is expected to come into force in 2027.*

Every rule in the app's code lives in `web/src/core/rules.ts` and cites this file. When regulations change, update this file first, then the code and its tests.

## Scope and dates

| Rule | Detail | Response ref. |
|---|---|---|
| Who | Domestic privately rented homes in England and Wales | p.6 |
| Standard until 30 Sep 2030 | EPC **E** (existing MEES) | p.7 |
| Higher standard applies | **All tenancies from 1 October 2030**; no earlier date for new tenancies | p.7, p.23 |
| Fine | Up to **£30,000 per property per breach** | p.9 |

## Two routes to compliance

**Route 1: "legacy EER" (what Path to C optimises for).** A property rated **C or above on the Energy Efficiency Rating (EER)** before **1 October 2029** counts as compliant with the higher standard until that EPC expires or is replaced. EPC validity stays at 10 years, so an EPC lodged in September 2029 could cover the property into 2039. Landlords have **up to and including 30 September 2029** to use this route (p.7–8, p.53).

The EER is today's headline 1–100 SAP-based rating. Band C means **69–80**.

**Route 2: new metrics.** Properties not at EER C by 1 October 2029 must meet:

- a primary standard on the new fabric performance metric, and
- a secondary standard on *either* the smart readiness *or* the heating system metric, at the landlord's choice.

These metrics come from the Home Energy Model (HEM), which isn't live yet. Under this route, landlords must commission a reformed EPC before works and another after them, and both EPC costs count towards the cap (p.7–8, p.54). Path to C explains this route but can't model it until HEM-based EPCs exist.

## Cost cap

- Landlords must invest **up to £10,000 per property** (including VAT), as a maximum over a 10-year period (p.7).
- Properties valued **below £100,000** have a lower cap equal to **10% of the property's value**. This is the "property value adjustment" (p.23).
- Spend on relevant measures **from 1 October 2025** counts towards the cap (p.23, p.45).
- Between 1 October 2025 and 30 September 2029, spend on any measure recommended by an existing RdSAP EPC counts, **except installing fossil fuel heating** such as a new gas boiler (p.45, p.53–54).
- Third-party funding counts towards the cap, including government schemes, **except the Boiler Upgrade Scheme** (p.23, p.44).
- The government's estimated average spend is **£5,400 per property** after applying the cap (p.7).

## Exemptions (future regime)

| Exemption | When it applies | Valid for |
|---|---|---|
| High-cost | The cheapest recommended improvement alone would exceed the cap (inc. VAT) | 5 years |
| All relevant improvements made | No further recommendations, and the property is still below standard | 5 years |
| Cost cap | Spent up to or over the cap, or the next cheapest improvement would push spend over it | **10 years** |
| Property value adjustment | Cap = lower of £10,000 or 10% of value (homes under £100k) | **10 years** |
| Solid wall insulation | The landlord chooses not to install SWI and records it | 5 years |
| Negative impacts | Merges devaluation and wall-insulation exemptions; evidence that a measure would harm the property | **10 years** |
| Third-party consent | Consent refused by the tenant, superior landlord, planning authority, etc. | 5 years |
| New landlord | Recently became landlord of a tenanted property | 6 months |

Exemptions are measure-specific. The landlord must still install all other relevant measures within the cap (p.8–9). "Typically 5 years" applies where the response gives no length.

## Support mentioned in the response

- Boiler Upgrade Scheme: £7,500 for hydronic heat pumps, which doesn't count towards the cap. The worked example in the response is an £11,000 heat pump installed using £3,500 of the cap (p.44).
- Warm Homes: Local Grant, and ECO4, which ends in 2026 (p.43).
- Zero-rate VAT on energy-saving materials until March 2027 (p.6).

## What this means for the product

1. The planner targets **EER ≥ 69 by 30 September 2029**. That's the cheapest way to lock in compliance, and it's measurable with today's certificates.
2. Plans count spend against the cap the way the rules do: fossil-fuel heating spend is excluded, BUS grants are excluded, and EPC costs are included.
3. If reaching C costs more than the cap, the planner says so and shows the cost-cap exemption route rather than inventing a plan.
4. Every regulatory statement in the UI carries a "last checked" date and links here.
