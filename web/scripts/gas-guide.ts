/**
 * Renders the gas boiler guide (/guides/gas-boiler/).
 *
 * Figures come from data/study/gas-boilers.json (pathtoc study) and the gasBoilers part of
 * data/study/simulation.json (scripts/simulate.ts). Dates and the cap come from RULES. The
 * other regulatory facts are cited in docs/REGULATIONS.md. tests/gas-guide.test.ts checks
 * that the committed page matches the data and that the claims made in words still hold.
 */
import { formatGbp } from "../src/core/money";
import { formatLongDate, RULES } from "../src/core/rules";
import {
  barTable,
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
import { GROUP_COPY, type GroupProfile } from "./guides";

interface ShareAtC {
  rentals: number;
  cOrAboveShare: number;
}

export interface GasBoilerProfile extends ShareAtC {
  shareOfRentals: number;
  otherHeating: ShareAtC;
  otherBoilers: Array<ShareAtC & { fuel: string }>;
  belowC: number;
  bandDShareOfBelowC: number;
  medianPointsShort: number;
  nearlyThereShare: number;
  types: Array<ShareAtC & { group: string; otherHeating: ShareAtC }>;
  eras: Array<ShareAtC & { era: string }>;
  recommendations: GroupProfile["recommendations"];
}

export interface GasBoilerSimulation {
  n: number;
  shareWithinCap: number;
  shareOverCap: number;
  shareUnreachable: number;
  medianCheapestCost: number | null;
  medianPointsShort: number | null;
  measuresInCheapestPlans: Array<{ measure: string; share: number }>;
  sharePlansKeepingBoiler: number;
  sharePlansWithOneMeasure: number;
}

export const GAS_GUIDE_TITLE = "Can a rental with a gas boiler reach EPC C?";

const RENTAL_RULES_URL =
  "https://www.gov.uk/government/consultations/improving-the-energy-performance-of-privately-rented-homes-2025-update/outcome/improving-the-energy-performance-of-privately-rented-homes-government-response-html";
const NEW_EPC_URL =
  "https://www.gov.uk/government/consultations/home-energy-model-energy-performance-certificates/outcome/home-energy-model-energy-performance-certificates-consultation-government-response";

/** The government's example of the total price of a heat pump, before the grant. */
const EXAMPLE_HEAT_PUMP_GBP = 11_000;

/** Where every gas-heated rental stands: at C, within reach, over the cap, out of reach. */
export function standing(profile: GasBoilerProfile, sim: GasBoilerSimulation) {
  const below = 1 - profile.cOrAboveShare;
  return {
    atC: profile.cOrAboveShare,
    withinCap: below * sim.shareWithinCap,
    overCap: below * sim.shareOverCap,
    outOfReach: below * sim.shareUnreachable,
  };
}

export function renderGasGuide(profile: GasBoilerProfile, sim: GasBoilerSimulation): string {
  const cap = formatGbp(RULES.costCapGbp);
  const lastDay = formatLongDate(RULES.legacyRouteLastDay);
  const atC = pct(profile.cOrAboveShare);
  const description =
    `Yes: ${atC} of private rentals with a gas boiler are already at C, and most others can ` +
    `likely get there within the ${cap} cap. What the 2030 rules mean for you.`;

  const where = standing(profile, sim);
  const parts = [where.atC, where.withinCap, where.overCap, where.outOfReach];
  const shares = parts.map((p) => Math.round(p * 100));
  const meanings = [
    "at C or above already",
    "below C, but likely to reach it within the cap",
    "likely to reach C only by spending more than the cap",
    "unlikely to reach C, even with every recommended measure",
  ];

  const boiler = sim.measuresInCheapestPlans.find((m) => m.measure === "condensing_boiler");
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

  const typeRows = [...profile.types]
    .sort((a, b) => b.cOrAboveShare - a.cOrAboveShare)
    .map((t) => ({
      name: capitalise(GROUP_COPY[t.group]?.plural ?? t.group),
      share: t.cOrAboveShare,
      also: [pct(t.otherHeating.cOrAboveShare)],
    }));
  const eraRows = profile.eras.map((e) => ({
    name: ERA_LABEL[e.era] ?? e.era,
    share: e.cOrAboveShare,
  }));

  const [oil, lpg] = ["oil", "LPG"].map((fuel) => {
    const found = profile.otherBoilers.find((b) => b.fuel === fuel);
    if (!found) throw new Error(`No figures for ${fuel} boilers`);
    return pct(found.cOrAboveShare);
  });

  return `${head(GAS_GUIDE_TITLE, description)}      <div class="page-head page-head--art">
        <div class="container">
          <div>
            <h1>${GAS_GUIDE_TITLE}</h1>
            <p class="lead">
              Yes. Two in three already have. Most of the others can likely get there within the
              ${cap} cap, usually without touching the boiler. And the rules won't make you swap a
              working boiler for a heat pump.
            </p>
            <p class="page-head__note">
              Rules checked ${formatLongDate(RULES.lastChecked)}. They aren't law yet.
            </p>
          </div>
          ${drawing("gas-boiler", "eager")}
        </div>
      </div>
      <div class="figures-band">
        <dl class="container figures">
${figure(atC, "of rentals with a gas boiler are already at C or above", `Against ${pct(profile.otherHeating.cOrAboveShare)} of rentals heated another way.`)}
${figure(pct(sim.shareWithinCap), `of the rest can likely reach C within the ${cap} cap`, "At least an 80% chance, at the EPCs' own indicative prices.")}
${figure(pct(sim.sharePlansKeepingBoiler), "of the cheapest plans leave the boiler alone", "They use insulation, solar panels or better controls instead.")}
${figure(`${profile.medianPointsShort} points`, "is the typical gap for those below C", `${pct(profile.nearlyThereShare)} are within 5 points of band C.`)}
        </dl>
      </div>
      <div class="container article">
      <article class="sections">
        <section class="prose" aria-labelledby="today">
          <h2 id="today">Where gas-heated rentals stand today</h2>
          <p>
            Almost nine in ten private rentals with a mains gas boiler are at C already, or could
            likely get there within the ${cap} cap.
          </p>
          <div class="share">
            <!-- share:${shares.join(",")} -->
            <ul class="share__parts">
${shares.map((s, i) => `              <li><!-- key:${i},${shares.length} --><strong>${s}%</strong> ${meanings[i]}</li>`).join("\n")}
            </ul>
          </div>
          <p class="small muted">
            From ${count(profile.rentals)} private rentals with a mains gas boiler, assessed in
            2025–26 under today's method (RdSAP 10). We ran our planner on ${count(sim.n)} of those
            below C. Percentages are rounded, so they may not add up to 100%.
          </p>
          <p>
            If a home can't reach C within the cap, you'd spend up to the cap on recommended
            measures, then register an exemption that lasts 10 years.
          </p>
        </section>

        <section class="prose" aria-labelledby="ways">
          <h2 id="ways">Two ways to meet the 2030 standard with a gas boiler</h2>
          <p>
            The government plans to require C for all private rentals in England and Wales from
            ${formatLongDate(RULES.higherStandardFrom)}. There are two ways to show it, and you can
            keep your gas boiler with either.
          </p>
          <h3>1. Reach C on today's rating by ${lastDay}</h3>
          <p>
            This is the simpler way. Today's rating is based on running costs, and gas costs less per
            unit than electricity, so a gas boiler doesn't hold a home back. A C on an EPC lodged by
            ${lastDay} counts until that EPC expires or is replaced. EPCs last
            ${RULES.epcValidityYears} years.
          </p>
          <h3>2. Use the ratings on new-style EPCs</h3>
          <p>
            New-style EPCs are due in the second half of 2027. They rate the building's fabric, its
            heating and its smart technology separately. You'd need a C for fabric, plus a C for
            either heating or smart readiness. You choose which.
          </p>
          <p>
            A home heated only by gas can't get a C for heating, so you'd choose smart readiness. That
            takes smart meters for electricity and gas, and usually solar panels, a battery or both.
          </p>
          <div class="notice">
            <strong>The government's own example</strong>
            <p>
              A house with a gas boiler, loft, cavity wall and floor insulation, smart meters and a
              large battery. It would meet the planned standard, even with an F for heating:
            </p>
            <dl class="ratings">
              <div><dt>Fabric</dt><dd><span class="band" data-band="C">C</span></dd></div>
              <div><dt>Heating</dt><dd><span class="band" data-band="F">F</span></dd></div>
              <div><dt>Smart readiness</dt><dd><span class="band" data-band="C">C</span></dd></div>
            </dl>
            <p class="small muted">
              Published in December 2026 as an illustration. The details may still change.
            </p>
          </div>
        </section>

        <section class="prose" aria-labelledby="measures">
          <h2 id="measures">What usually gets a gas-heated home to C</h2>
          <p>
            The measures that appear most often in the cheapest likely plans for gas-heated rentals
            below C, with what they typically add and cost:
          </p>
${table(
  "Measures in the cheapest plans for gas-heated rentals",
  ["Measure", "In cheapest plans", "Typical points added", "Typical EPC cost"],
  [false, true, true, true],
  measureRows,
)}
          <p>
            Nearly half of these plans (${pct(sim.sharePlansWithOneMeasure)}) need just one measure. A
            new boiler is rarely part of the answer: it's in ${pct(boiler?.share ?? 0)} of them.
          </p>
          <p class="small muted">
            Typical values are medians. Costs are the indicative mid-points printed on EPCs, which
            are often higher than market quotes, especially for solar PV.
          </p>
        </section>

        <section class="prose" aria-labelledby="homes">
          <h2 id="homes">Gas heating isn't what holds homes back today</h2>
          <p>
            In every property type, rentals with a gas boiler are more likely to be at C than rentals
            heated another way.
          </p>
${barTable(
  "Rentals at C or above, by property type and heating",
  ["At C or above", "Gas boiler", "Other heating"],
  typeRows,
)}
          <p>
            Age makes a bigger difference, because newer homes were built with more insulation. For
            rentals with a gas boiler:
          </p>
${barTable("Gas-heated rentals at C or above, by age", ["Built", "At C or above"], eraRows)}
        </section>

        <section class="prose" aria-labelledby="questions">
          <h2 id="questions">Common questions</h2>
          <h3>Do I have to replace a working boiler?</h3>
          <p>
            No. The government says landlords won't have to replace a working heating system with a
            heat pump to meet the standard, in any circumstances. If none of the smart readiness
            measures can be fitted within the cap, you won't have to upgrade the heating instead.
          </p>
          <h3>Does a new gas boiler count towards the ${cap} cap?</h3>
          <p>
            No. Installing fossil-fuel heating doesn't count, even though a more efficient boiler can
            raise today's rating. Insulation, solar panels and heating controls do count, if your EPC
            recommends them and the work was done on or after ${formatLongDate(RULES.spendCountsFrom)}.
          </p>
          <h3>Should I switch to a heat pump?</h3>
          <p>
            It's your choice. A heat pump can get a C for heating on new-style EPCs. The
            ${formatGbp(RULES.boilerUpgradeSchemeGbp)} Boiler Upgrade Scheme grant doesn't use up your
            cap, so ${formatGbp(EXAMPLE_HEAT_PUMP_GBP)} of work would take
            ${formatGbp(EXAMPLE_HEAT_PUMP_GBP - RULES.boilerUpgradeSchemeGbp)} of it. The government
            hasn't decided how to rate hybrids, which pair a heat pump with a gas boiler. It plans an
            update in the first half of 2027.
          </p>
          <h3>What about oil and LPG boilers?</h3>
          <p>
            They start further back: ${oil} of rentals with an oil boiler and ${lpg} with an LPG boiler
            are at C or above today. On new-style EPCs, a home heated only by oil or LPG can't get a C
            for heating either.
          </p>
        </section>

        <section class="prose" aria-labelledby="next">
          <h2 id="next">What to do now</h2>
          <ol>
            <li>
              <strong>Check your EPC's rating and expiry date.</strong> If it's a C but runs out before
              ${lastDay}, get a new one by then.
            </li>
            <li>
              <strong>If you're below C, start with the cheapest measures on your EPC.</strong> Most
              gas-heated homes are only a few points short.
            </li>
            <li>
              <strong>Get a new EPC after the work,</strong> lodged by ${lastDay}, to lock in your C.
            </li>
          </ol>
          <p>
            Path to C reads your EPC and finds the cheapest route to C for your home, free and without
            signing up.
          </p>
          <p><a class="button" href="/">Find your EPC</a></p>
          <p class="small">
            Or <a href="/plan/?example=terrace">see an example plan</a>, read
            <a href="/rules/">the 2030 rules in full</a>, or browse
            <a href="/guides/">guides by property type</a>.
          </p>
        </section>

        <section class="prose" aria-labelledby="sources">
          <h2 id="sources">Sources</h2>
          <ul>
            <li>
              <a href="${RENTAL_RULES_URL}" rel="noopener">Improving the energy performance of privately rented homes: government response</a>, January 2026.
            </li>
            <li>
              <a href="${NEW_EPC_URL}" rel="noopener">Home Energy Model energy performance certificates: government response</a>, December 2026.
            </li>
            <li>
              Certificates lodged in 2025–26 on the Energy Performance of Buildings Register (Open
              Government Licence v3.0), a sample of about 1.1 million. See our
              <a href="/insights/">data insights</a> and <a href="/methodology/">how estimates work</a>.
            </li>
          </ul>
        </section>
      </article>
      <!-- contents -->
      </div>
${FOOT}`;
}
