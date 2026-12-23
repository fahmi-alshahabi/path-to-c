/**
 * Renders the property-type guides and the guides index (/guides/...) from the pipeline's
 * aggregates. The gas boiler guide is in gas-guide.ts.
 *
 * Pure functions: scripts/build-guides.ts writes the pages, and tests/guides.test.ts checks
 * the committed pages still match the data. Every number on a guide comes from
 * data/study/guides-profile.json (pathtoc study) or data/study/simulation.json
 * (scripts/simulate.ts); the hand-written notes below are general or regulatory facts.
 */
import {
  capitalise,
  count,
  drawing,
  ERA_LABEL,
  escapeHtml,
  FOOT,
  figure,
  gbp,
  head,
  measureName,
  pct,
  table,
} from "./guide-parts";

export interface EraProfile {
  era: string;
  rentals: number;
  belowCShare: number;
  medianSap: number;
}

export interface GroupProfile {
  group: string;
  rentals: number;
  belowCShare: number;
  medianSap: number;
  belowC: number;
  eras: EraProfile[];
  recommendations: Array<{
    measure: string;
    shareOfBelowC: number;
    medianUplift: number;
    medianCostMid: number | null;
  }>;
}

export interface GroupSimulation {
  group: string;
  n: number;
  shareWithinCap: number;
  shareOverCap: number;
  shareUnreachable: number;
  medianCheapestCost: number | null;
  medianPointsShort: number | null;
  measuresInCheapestPlans: Array<{ measure: string; share: number }>;
  eras: Array<{
    era: string;
    n: number;
    shareWithinCap: number;
    medianCheapestCost: number | null;
  }>;
}

interface GroupCopy {
  singular: string;
  plural: string;
  notes: string[];
}

const SOLID_WALL_NOTE =
  "Solid wall insulation often adds the most points, but it is costly and disruptive. You may choose not to install it and register a solid wall insulation exemption instead, but you must still do the other relevant measures within the cap.";
const CONSENT_NOTE =
  "Work on external walls, roofs, windows or shared heating often needs the freeholder's consent, and sometimes planning permission. If consent is refused, a third-party consent exemption may apply (valid for 5 years).";

export const GROUP_COPY: Readonly<Record<string, GroupCopy>> = {
  "terraced-house": {
    singular: "terraced house",
    plural: "terraced houses",
    notes: [
      `Older terraces usually have solid brick walls. ${SOLID_WALL_NOTE}`,
      "A mid-terrace shares two walls with its neighbours, so it loses less heat than an end-terrace of the same age.",
      "Suspended timber floors are common in older terraces. They can often be insulated from below where there is a cellar or enough crawl space.",
    ],
  },
  "semi-detached-house": {
    singular: "semi-detached house",
    plural: "semi-detached houses",
    notes: [
      "If your EPC lists the walls as an unfilled cavity, cavity wall insulation is usually one of the cheapest ways to gain points.",
      `Pre-war semis may have solid walls. ${SOLID_WALL_NOTE}`,
    ],
  },
  "detached-house": {
    singular: "detached house",
    plural: "detached houses",
    notes: [
      "Detached houses have four exposed walls and are usually larger, so insulation and heating upgrades cost more.",
      SOLID_WALL_NOTE,
    ],
  },
  flat: {
    singular: "flat",
    plural: "flats",
    notes: [
      CONSENT_NOTE,
      "Flats with electric heating are often recommended high heat retention storage heaters, which can add several points on their own.",
    ],
  },
  maisonette: {
    singular: "maisonette",
    plural: "maisonettes",
    notes: [CONSENT_NOTE],
  },
  bungalow: {
    singular: "bungalow",
    plural: "bungalows",
    notes: [
      "A bungalow has a large roof and floor for its size, so loft and floor insulation matter more than in a house.",
    ],
  },
};

/** The type with the lowest share within the cap gets a plain warning. */
function isHardest(sim: GroupSimulation, all: readonly GroupSimulation[]): boolean {
  return all.every((s) => s.group === sim.group || s.shareWithinCap > sim.shareWithinCap);
}

export function renderGuide(
  profile: GroupProfile,
  sim: GroupSimulation,
  allSims: readonly GroupSimulation[],
): string {
  const copy = GROUP_COPY[profile.group];
  if (!copy) throw new Error(`No copy for guide group ${profile.group}`);
  const title = `How to get a rented ${copy.singular} to EPC C`;
  const description =
    `${pct(profile.belowCShare)} of privately rented ${copy.plural} are below EPC band C. ` +
    `${pct(sim.shareWithinCap)} of those could likely reach C within the £10,000 cap. ` +
    `Costs, measures and ages, from ${count(profile.rentals)} rental EPCs.`;

  const simEras = new Map(sim.eras.map((e) => [e.era, e]));
  const eraRows = profile.eras.map((e) => {
    const s = simEras.get(e.era);
    return [
      ERA_LABEL[e.era] ?? e.era,
      count(e.rentals),
      pct(e.belowCShare),
      String(Math.round(e.medianSap)),
      s ? pct(s.shareWithinCap) : "–",
    ];
  });

  const recs = new Map(profile.recommendations.map((r) => [r.measure, r]));
  const measureRows = sim.measuresInCheapestPlans
    .filter((m) => m.measure !== "other")
    .map((m) => {
      const r = recs.get(m.measure);
      return [
        escapeHtml(measureName(m.measure)),
        pct(m.share),
        r ? `+${Math.round(r.medianUplift)}` : "–",
        r?.medianCostMid != null ? gbp(r.medianCostMid) : "–",
      ];
    });

  const notes = [...copy.notes];
  if (isHardest(sim, allSims)) {
    notes.push(
      `${capitalise(copy.plural)} have the lowest share of any property type able to reach C within the cap (${pct(sim.shareWithinCap)}). If yours can't, spend up to the cap on the best-value measures and register a cost cap exemption, valid for 10 years.`,
    );
  }
  const unreachable = sim.shareUnreachable;

  return `${head(title, description)}      <div class="page-head page-head--art">
        <div class="container">
          <div>
            <h1>${escapeHtml(title)}</h1>
            <p class="lead">
              In a sample of EPCs lodged in 2025–26, we found ${count(profile.rentals)} privately
              rented ${copy.plural} assessed under today's method (RdSAP 10). For ${count(sim.n)} of
              those below band C, we ran our planner to find the cheapest combination of the measures
              on each home's own EPC with at least an 80% chance of reaching C.
            </p>
          </div>
          ${drawing(profile.group, "eager")}
        </div>
      </div>
      <div class="figures-band">
        <dl class="container figures">
${figure(pct(profile.belowCShare), `of rented ${copy.plural} are below C`, `Median rating ${Math.round(profile.medianSap)}, against 69 for band C.`)}
${figure(pct(sim.shareWithinCap), "of those can likely reach C within the £10,000 cap", "At least an 80% chance, at the EPCs' own indicative prices.")}
${figure(sim.medianCheapestCost != null ? gbp(sim.medianCheapestCost) : "–", "median cost of the cheapest likely route", "Where C is reachable. Your own quotes may well be lower.")}
${figure(`${sim.medianPointsShort ?? "–"} points`, "median shortfall of those below C", `Of those below C, ${pct(unreachable)} are unlikely to reach C even with every recommended measure.`)}
        </dl>
      </div>
      <div class="container article">
      <article class="sections">
        <section class="prose" aria-labelledby="by-age">
          <h2 id="by-age">By age of the building</h2>
${table(
  `Rented ${copy.plural} by construction era`,
  ["Built", "Rentals", "Below C", "Median rating", "Within cap"],
  [false, true, true, true, true],
  eraRows,
)}
          <p class="small muted">
            "Within cap" is the share of below-C homes with a likely route to C within the £10,000
            cap. Eras come from the assessor's construction age band. A dash means too few homes
            to say.
          </p>
        </section>

        <section class="prose" aria-labelledby="measures">
          <h2 id="measures">What usually gets them to C</h2>
          <p>
            The measures that appear most often in the cheapest likely plans for below-C
            ${copy.plural}, with what they typically add and cost on these homes' EPCs:
          </p>
${table(
  `Measures in the cheapest plans for ${copy.plural}`,
  ["Measure", "In cheapest plans", "Typical points added", "Typical EPC cost"],
  [false, true, true, true],
  measureRows,
)}
          <p class="small muted">
            Typical values are medians. Costs are the indicative mid-points printed on EPCs, which
            are often higher than market quotes, especially for solar PV. A dash means too few
            homes of this type had the measure recommended to say.
          </p>
        </section>

        <section class="prose" aria-labelledby="know">
          <h2 id="know">Things to know</h2>
          <ul>
${notes.map((n) => `            <li>${escapeHtml(n)}</li>`).join("\n")}
          </ul>
        </section>

        <section class="prose" aria-labelledby="check">
          <h2 id="check">Check your own ${copy.singular}</h2>
          <p>
            Every home is different, and your EPC already lists the measures an assessor
            recommended for it. Path to C reads it and tests every combination for you, free and
            without signing up.
          </p>
          <p><a class="button" href="/">Find your EPC</a></p>
          <p class="small">
            Or <a href="/plan/?example=terrace">see an example plan</a>, read
            <a href="/rules/">the 2030 rules</a>, or browse <a href="/guides/">other property types</a>.
          </p>
        </section>

        <p class="small muted">
          Data: certificates lodged in 2025–26 on the Energy Performance of Buildings Register
          (Open Government Licence v3.0), a sample of about 1.1 million. Percentages are
          indicative. Method and caveats: <a href="/insights/">data insights</a> and
          <a href="/methodology/">how estimates work</a>.
        </p>
      </article>
      <!-- contents -->
      </div>
${FOOT}`;
}

export function renderIndex(
  profiles: readonly GroupProfile[],
  sims: readonly GroupSimulation[],
  gas: { cOrAboveShare: number; shareWithinCap: number },
): string {
  const simByGroup = new Map(sims.map((s) => [s.group, s]));
  const cards = profiles
    .filter((p) => GROUP_COPY[p.group] && simByGroup.has(p.group))
    .map((p) => {
      const copy = GROUP_COPY[p.group] as GroupCopy;
      const sim = simByGroup.get(p.group) as GroupSimulation;
      const cost =
        sim.medianCheapestCost === null
          ? ""
          : ` The typical route costs <strong>${gbp(sim.medianCheapestCost)}</strong>.`;
      return `          <li>
            <a class="type" href="/guides/${p.group}/">
              ${drawing(p.group, "lazy")}
              <h2>${escapeHtml(capitalise(copy.plural))}</h2>
              <p>
                ${pct(p.belowCShare)} are below C. Of those, <strong>${pct(sim.shareWithinCap)}</strong> can
                likely reach it within the cap.${cost}
              </p>
            </a>
          </li>`;
    });
  return `${head(
    "EPC C guides for landlords",
    "How to get a rented terraced house, semi, detached house, flat, maisonette or bungalow to EPC band C, or a home with a gas boiler: costs and measures from 161,499 rental EPCs.",
  )}      <div class="page-head">
        <div class="container">
          <h1>EPC C guides for landlords</h1>
          <p class="lead">
            What it typically takes to get a rented home to band C, by property type and with a gas
            boiler. From real 2025–26 EPCs and our planner's results for thousands of rentals.
          </p>
        </div>
      </div>
      <section class="section" aria-label="Guides">
        <div class="container">
          <ul class="types">
${cards.join("\n")}
            <li class="types__wide">
              <a class="type type--wide" href="/guides/gas-boiler/">
                ${drawing("gas-boiler", "lazy")}
                <div>
                  <h2>Homes with a gas boiler</h2>
                  <p>
                    ${pct(gas.cOrAboveShare)} are at C already. Of the rest,
                    <strong>${pct(gas.shareWithinCap)}</strong> can likely reach it within the cap,
                    usually without a new boiler. What the 2030 rules mean for yours.
                  </p>
                </div>
              </a>
            </li>
          </ul>
          <p class="small muted mt-3">
            "Below C" is the share of private rentals rated below band C. "Within the cap" is the
            share of those with a likely route to C (an 80% chance) whose middle cost estimate
            fits the £10,000 cap. The typical cost is the median for the cheapest likely route,
            where there is one, at the indicative prices on the EPCs.
          </p>
          <p class="mt-2">
            For your own home, <a href="/">find your EPC</a>. The plan uses your certificate's own
            recommendations, costs and step-by-step ratings.
          </p>
        </div>
      </section>
${FOOT}`;
}
