/**
 * The local figures page (/insights/areas/) and its CSV, from the study's results for each
 * postcode area (pipeline areas.py and scripts/simulate-areas.ts).
 *
 * Every row's shares are parts of the same whole, so they always add up: at C or above,
 * below C but likely to reach it within the cap, and below C but unlikely to within the cap.
 */
import { formatGbp } from "../src/core/money";
import { formatLongDate, parseIsoDate, RULES } from "../src/core/rules";
import { AREA_GRID, AREAS, REGIONS } from "./area-names";
import { count, escapeHtml, FOOT, head, pct } from "./guide-parts";
import type { PlanSummary } from "./simulate-areas";

interface MixOfHomes {
  rentals: number;
  belowCShare: number;
  flatShare: number;
  olderShare: number;
  gasBoilerShare: number;
}

export interface AreaFigures {
  area: string;
  rentals: number;
  belowC: number;
  belowCShare: number;
  /** 95% margin on belowCShare, as a share. */
  margin: number;
  /** The share you'd expect from the area's mix of property type, age and heating. */
  expectedShare: number;
}

export interface AreaProfile {
  /** The first and last days these homes' certificates were lodged. */
  from: string;
  to: string;
  minRentals: number;
  national: MixOfHomes & { margin: number };
  highest: MixOfHomes & { areas: string[] };
  lowest: MixOfHomes & { areas: string[] };
  explainedByMix: number;
  areas: AreaFigures[];
  tooFew: Array<{ area: string; rentals: number }>;
}

export interface AreaPlans {
  generatedOn: string;
  national: PlanSummary;
  areas: Array<PlanSummary & { area: string }>;
}

export const AREAS_TITLE = "Rentals below EPC C: figures for 100 postcode areas";
export const CSV_PATH = "/data/rentals-below-c-by-area.csv";

const HOUSING_SURVEY_URL =
  "https://www.gov.uk/government/statistics/chapters-for-english-housing-survey-2024-to-2025-headline-findings-on-housing-quality-and-energy-efficiency/chapter-2-energy-efficiency";
const COUNCIL_FIGURES_URL =
  "https://www.gov.uk/government/statistics/energy-performance-of-new-and-existing-dwellings-in-england-and-wales-annual-2026";
const REPORT_URL =
  "https://github.com/fahmi-alshahabi/path-to-c/blob/main/docs/DATA_REPORT.md#8-local-figures";

/** The map's shades. Areas are placed by the rounded figure that the page shows. */
export const SHADES = [
  { below: 30, label: "Under 30%" },
  { below: 35, label: "30–34%" },
  { below: 40, label: "35–39%" },
  { below: 45, label: "40–44%" },
  { below: 101, label: "45% or more" },
] as const;

export function shade(belowCShare: number): number {
  const shown = Math.round(belowCShare * 100);
  return SHADES.findIndex((s) => shown < s.below) + 1;
}

export interface Standing {
  atC: number;
  withinCap: number;
  notWithinCap: number;
  belowC: number;
}

/** Whole percentages of all rentals that always add up to 100. */
export function standing(belowCShare: number, withinCapShare: number): Standing {
  const belowC = Math.round(belowCShare * 100);
  const withinCap = Math.min(belowC, Math.round(belowCShare * withinCapShare * 100));
  return { atC: 100 - belowC, withinCap, notWithinCap: belowC - withinCap, belowC };
}

export const areaName = (code: string) => {
  const entry = AREAS[code];
  if (!entry) throw new Error(`No name for postcode area ${code}`);
  return entry[0];
};

/** Other towns and counties someone might search for, beyond the places the page shows. */
export function alsoFoundBy(code: string): string {
  const regions = Object.keys(REGIONS).filter((r) => REGIONS[r]?.split(" ").includes(code));
  return [AREAS[code]?.[2], ...regions].filter(Boolean).join(", ");
}

/** "Bristol (BS)" */
export const nameWithCode = (code: string) => `${areaName(code)} (${code})`;

interface Row extends AreaFigures, Standing {}

function rowsFor(profile: AreaProfile, plans: AreaPlans): Map<string, Row> {
  const byArea = new Map(plans.areas.map((p) => [p.area, p]));
  return new Map(
    profile.areas.map((a) => {
      const plan = byArea.get(a.area);
      if (!plan) throw new Error(`No planner results for ${a.area}`);
      return [a.area, { ...a, ...standing(a.belowCShare, plan.withinCapShare) }];
    }),
  );
}

/** Of the below-C homes in a group of areas, the share that can likely reach C in the cap. */
export function withinCapAcross(codes: readonly string[], plans: AreaPlans): number {
  const chosen = plans.areas.filter((p) => codes.includes(p.area));
  const homes = chosen.reduce((n, p) => n + p.homes, 0);
  return chosen.reduce((n, p) => n + p.homes * p.withinCapShare, 0) / homes;
}

const PITCH = 10;
const TILE = 9.2;

/** Moves round the chosen tile (src/client/areas.ts), with a white gap so the shade still reads. */
const RING = `<g class="map__ring" id="map-ring"><rect class="map__gap" x="-0.9" y="-0.9" width="11" height="11" rx="2.6"/><rect x="-1" y="-1" width="11.2" height="11.2" rx="2.7"/></g>`;

/** One tile per area, as links to the table's rows. Colours come from the stylesheet. */
export function tileMap(profile: AreaProfile): string {
  const shares = new Map(profile.areas.map((a) => [a.area, a.belowCShare]));
  const columns = AREA_GRID[0]?.length ?? 0;
  const tiles = AREA_GRID.flatMap((row, y) =>
    row.flatMap((code, x) => {
      if (!code) return [];
      const share = shares.get(code);
      const left = x * PITCH + (PITCH - TILE) / 2;
      const top = y * PITCH + (PITCH - TILE) / 2;
      return `<a class="shade-${share === undefined ? 0 : shade(share)}" href="#area-${code}" data-tile="${code}" tabindex="-1"><rect x="${left.toFixed(1)}" y="${top.toFixed(1)}" width="${TILE}" height="${TILE}" rx="1.7"/><text x="${x * PITCH + PITCH / 2}" y="${(y * PITCH + PITCH / 2 + 1.45).toFixed(2)}">${code}</text></a>`;
    }),
  );
  return `<svg class="map__tiles" viewBox="0 0 ${columns * PITCH} ${AREA_GRID.length * PITCH}" aria-hidden="true" focusable="false">${tiles.join("")}${RING}</svg>`;
}

const bar = (s: Standing) => `<!-- area-bar:${s.atC},${s.withinCap},${s.notWithinCap} -->`;

/** The highest or lowest areas, each with its rentals split into the three parts. */
function endTable(label: string, codes: readonly string[], rows: Map<string, Row>): string {
  const body = codes
    .map((code) => {
      const row = rows.get(code);
      if (!row) throw new Error(`No figures for ${code}`);
      return `                <tr><th scope="row">${escapeHtml(nameWithCode(code))}</th><td class="bars__track">${bar(row)}</td><td class="num">${row.belowC}%</td></tr>`;
    })
    .join("\n");
  return `          <section class="table-wrap" tabindex="0" aria-label="${escapeHtml(label)}">
            <table class="bars bars--split">
              <caption class="visually-hidden">${escapeHtml(label)}</caption>
              <thead>
                <tr><th scope="col">Postcode area</th><td class="bars__track"></td><th scope="col" class="num">Below C</th></tr>
              </thead>
              <tbody>
${body}
              </tbody>
            </table>
          </section>`;
}

const num = (value: string | number, extra = "") =>
  `<td class="num${extra ? ` ${extra}` : ""}">${value}</td>`;

function areaRow(code: string, cells: string): string {
  const [name, places] = AREAS[code] ?? [];
  const also = alsoFoundBy(code);
  if (!name || !places) throw new Error(`No name for postcode area ${code}`);
  const more = also ? ` data-also="${escapeHtml(also)}"` : "";
  return `                <tr id="area-${code}" data-area="${code}"${more}><th scope="row"><span class="areas__code">${code}</span> <span class="areas__name">${escapeHtml(name)}</span> <span class="areas__places">${escapeHtml(places)}</span></th>${cells}</tr>`;
}

function fullTable(profile: AreaProfile, plans: AreaPlans, rows: Map<string, Row>): string {
  const national = standing(profile.national.belowCShare, plans.national.withinCapShare);
  const figures = (s: Standing, margin: number, rentals: number) =>
    [
      num(`${s.belowC}%`),
      num(`${s.withinCap}%`),
      num(`${s.notWithinCap}%`),
      num(`±${(margin * 100).toFixed(1)}`, "areas__extra"),
      num(count(rentals), "areas__extra"),
    ].join("");
  const tooFew = new Map(profile.tooFew.map((a) => [a.area, a.rentals]));
  const codes = [...rows.keys(), ...tooFew.keys()].sort();
  const body = codes.map((code) => {
    const row = rows.get(code);
    return row
      ? areaRow(code, figures(row, row.margin, row.rentals))
      : areaRow(
          code,
          `<td class="num areas__few" colspan="3">Too few homes to say</td>${num("–", "areas__extra")}${num(count(tooFew.get(code) ?? 0), "areas__extra")}`,
        );
  });
  const label = "Private rentals below C in every postcode area";
  return `          <section class="table-wrap" tabindex="0" aria-label="${label}">
            <table class="areas" id="areas-table">
              <caption class="visually-hidden">${label}</caption>
              <thead>
                <tr><th scope="col">Postcode area</th><th scope="col" class="num nowrap">Below C</th><th scope="col" class="num">Likely within the cap</th><th scope="col" class="num">Unlikely within the cap</th><th scope="col" class="num areas__extra">Margin, points</th><th scope="col" class="num areas__extra">Homes</th></tr>
              </thead>
              <tbody>
                <tr id="area-all" class="areas__all"><th scope="row"><span class="areas__name">England and Wales</span></th>${figures(national, profile.national.margin, profile.national.rentals)}</tr>
${body.join("\n")}
              </tbody>
            </table>
          </section>`;
}

/** The spreadsheet version, for anyone who wants to sort it or check it. */
export function areasCsv(profile: AreaProfile, plans: AreaPlans): string {
  const rows = rowsFor(profile, plans);
  const quoted = (text: string) => (text.includes(",") ? `"${text}"` : text);
  const lines = [...rows.values()].map((r) => {
    const [name = "", places = ""] = AREAS[r.area] ?? [];
    return [
      r.area,
      quoted(name),
      quoted(places),
      r.rentals,
      (r.belowCShare * 100).toFixed(1),
      (r.margin * 100).toFixed(1),
      r.withinCap,
      r.notWithinCap,
    ].join(",");
  });
  return `${[
    "postcode_area,name,includes,private_rentals_assessed_2025_26,below_c_percent,margin_points,likely_to_reach_c_within_cap_percent,unlikely_to_within_cap_percent",
    ...lines,
  ].join("\n")}\n`;
}

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });
const month = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function renderAreas(profile: AreaProfile, plans: AreaPlans): string {
  const rows = rowsFor(profile, plans);
  const cap = formatGbp(RULES.costCapGbp);
  const { national, highest, lowest } = profile;
  const all = standing(national.belowCShare, plans.national.withinCapShare);
  const below = (code: string) => `${rows.get(code)?.belowC}%`;
  const first = highest.areas[0] ?? "";
  const last = lowest.areas.at(-1) ?? "";
  const expected = (code: string) => pct(rows.get(code)?.expectedShare ?? 0);
  const description = `What share of private rentals near you are below EPC band C? It runs from ${below(last)} around ${areaName(last)} to ${below(first)} around ${areaName(first)}. See 100 areas of England and Wales.`;
  const meanings = [
    "at C or above already",
    `likely to reach C within the ${cap} cap`,
    "unlikely to within the cap",
  ];
  const parts = [all.atC, all.withinCap, all.notWithinCap];
  const key = parts
    .map(
      (part, i) =>
        `<li><!-- key:${i},4 --><span><strong data-part="${i}">${part}%</strong> ${meanings[i]}</span></li>`,
    )
    .join("\n                ");
  const barKey = meanings.map((m, i) => `<li><!-- key:${i},4 -->${m}</li>`).join("");
  const legend = [
    ...SHADES.map((s, i) => `<li><span class="map__swatch shade-${i + 1}"></span>${s.label}</li>`),
    `<li><span class="map__swatch shade-0"></span>Too few homes</li>`,
  ].join("");
  // Central London has two of these codes, so they're listed by name: "Central London (EC and WC)".
  const few = [...new Set(profile.tooFew.map((a) => areaName(a.area)))].map((name) => {
    const codes = profile.tooFew.filter((a) => areaName(a.area) === name).map((a) => a.area);
    return `${name} (${list.format(codes)})`;
  });
  const [from, to] = [profile.from, profile.to].map((day) => month.format(parseIsoDate(day)));

  return `${head(AREAS_TITLE, description, { script: "areas", generator: "build-areas" })}      <div class="page-head">
        <div class="container">
          <h1>How many rentals near you are below C?</h1>
          <p class="lead">
            C is the energy rating planned for private rentals from 2030. In England and Wales,
            ${all.belowC}% of those assessed since ${from} are below it. Locally, it runs from
            ${below(last)} around ${areaName(last)} to ${below(first)} around ${areaName(first)}.
          </p>
        </div>
      </div>
      <section class="explore" aria-labelledby="yours">
        <div class="container explore__grid">
          <div class="explore__side">
            <h2 id="yours">Find your area</h2>
            <form class="area-search" id="area-form" hidden>
              <label class="label" for="area-query">Postcode, town or county</label>
              <div class="search__bar">
                <input id="area-query" type="text" placeholder="BS6 or Bristol" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-describedby="area-status" />
                <button class="button" type="submit">Show</button>
              </div>
              <div id="area-status" role="status"></div>
            </form>
            <article class="area-card" id="area-card">
              <div class="area-card__head">
                <span class="area-card__code" id="area-code" hidden></span>
                <h3 id="area-name" tabindex="-1">England and Wales</h3>
              </div>
              <p class="area-card__places" id="area-places">All ${rows.size + profile.tooFew.length} postcode areas together.</p>
              <div id="area-figures">
                <p class="area-card__figure"><strong id="area-below">${all.belowC}%</strong> <span>of private rentals are below C</span></p>
                <p class="area-card__compare" id="area-compare" hidden></p>
                <div class="area-card__bar" id="area-bar">${bar(all)}</div>
                <ul class="area-card__parts">
                ${key}
                </ul>
              </div>
              <p class="area-card__basis" id="area-basis">Based on ${count(national.rentals)} homes with a new energy certificate since ${from}.</p>
              <p><a class="button" href="/">Check your own rental</a></p>
            </article>
          </div>
          <figure class="map" id="area-map">
            <figcaption class="map__title">Private rentals below C</figcaption>
            <ul class="map__key">${legend}</ul>
            ${tileMap(profile)}
            <button class="map__tip" id="map-tip" type="button" tabindex="-1" aria-hidden="true" hidden></button>
            <p class="map__note">
              Each tile is a postcode area: the letters a postcode starts with. They're all drawn
              the same size, so London looks bigger than it is.
            </p>
          </figure>
        </div>
      </section>
      <div class="container article">
      <article class="sections">
        <section class="prose" aria-labelledby="pattern">
          <h2 id="pattern">Where most rentals are below C, fewer can get there within the cap</h2>
          <p>
            The highest shares are around ${areaName(first)} (${below(first)}), around
            ${areaName(highest.areas[1] ?? "")} (${below(highest.areas[1] ?? "")}) and across north
            Wales (${below("LL")}). The lowest are around ${areaName(last)} (${below(last)}),
            ${areaName(lowest.areas.at(-2) ?? "")} (${below(lowest.areas.at(-2) ?? "")}) and in
            ${areaName(lowest.areas.at(-3) ?? "")} (${below(lowest.areas.at(-3) ?? "")}).
          </p>
          <p>
            Under the planned rules, a landlord wouldn't have to spend more than ${cap} on a
            property. In the ten highest areas, ${pct(withinCapAcross(highest.areas, plans))} of the
            rentals below C could likely get there for that. In the ten lowest,
            ${pct(withinCapAcross(lowest.areas, plans))} could.
          </p>
          <ul class="bar-key">${barKey}</ul>
          <h3>The ten highest</h3>
${endTable("The ten postcode areas with the highest share of rentals below C", highest.areas, rows)}
          <h3>The ten lowest</h3>
${endTable("The ten postcode areas with the lowest share of rentals below C", [...lowest.areas].reverse(), rows)}
        </section>

        <section class="prose" aria-labelledby="why">
          <h2 id="why">Why areas differ so much</h2>
          <p>
            Mostly, it's the homes. Flats and maisonettes make up ${pct(lowest.flatShare)} of
            rentals in the ten lowest areas, but only ${pct(highest.flatShare)} in the ten highest.
            They lose less heat than houses, because other homes surround them. Together, the type,
            age and heating of an area's homes explain nearly two-thirds of the differences.
          </p>
          <p>
            The rest is local, and our data can't say why. Going by its homes alone, you'd expect
            ${expected("B")} of rentals around Birmingham to be below C, but it's ${below("B")}.
            Liverpool goes the other way: you'd expect ${expected("L")}, and it's ${below("L")}.
          </p>
        </section>

        <section class="prose" aria-labelledby="rental">
          <h2 id="rental">What it means for your rental</h2>
          <p>
            The government plans to require C for every private rental in England and Wales from
            ${formatLongDate(RULES.higherStandardFrom).replace(" ", "&nbsp;")}. It isn't law yet.
            <a href="/rules/">Read the 2030 rules in plain English</a>.
          </p>
          <p>
            An area's figure can't tell you about one home, but its certificate can. Enter your
            postcode and we'll find the cheapest set of upgrades likely to get your rental to C.
          </p>
          <p><a class="button" href="/">Check your own rental</a></p>
        </section>

        <section class="prose" aria-labelledby="method">
          <h2 id="method">How we worked this out</h2>
          <ul>
            <li>
              <strong>The homes.</strong> We used ${count(national.rentals)} private rentals with an
              energy certificate from ${from} to ${to}, all rated under today's method.
              Each home counts once. Tenure is as the assessor recorded it.
            </li>
            <li>
              <strong>Not every rental is here.</strong> These are homes that needed a new
              certificate, and some got one because they'd just been improved. Across all rentals,
              the share below C is higher: the
              <a href="${HOUSING_SURVEY_URL}" rel="noopener">English Housing Survey</a> put it at
              about half in England in 2024.
            </li>
            <li>
              <strong>Areas are bigger than their names.</strong> A postcode area is usually named
              after one town in it. LL is Llandudno, but it covers most of north Wales.
            </li>
            <li>
              <strong>Small gaps may be chance.</strong> Each area's figure could be out by 1 to 6
              points either way. The table shows the margin for each one.
            </li>
            <li>
              <strong>Bulk surveys are left out.</strong> When a landlord has hundreds of homes
              assessed in one go, it can swing a local figure. That's the main reason the total here
              is a little lower than on our <a href="/insights/">data insights page</a>.
            </li>
            <li>
              <strong>"Likely within the cap"</strong> means our planner found upgrades on the
              home's own certificate, at the certificate's own prices and for ${cap} or less, that
              give at least an 80% chance of C. <a href="/methodology/">See how estimates work</a>.
            </li>
            <li>
              <strong>Too few homes.</strong> ${list.format(few)} had fewer than
              ${profile.minRentals} rentals in our data, so they have no figure.
            </li>
          </ul>
          <p>
            Looking for council areas? The government publishes
            <a href="${COUNCIL_FIGURES_URL}" rel="noopener">energy ratings by council</a> for all
            homes, not just rentals. Our full method and code are on
            <a href="${REPORT_URL}" rel="noopener">GitHub</a>.
          </p>
        </section>

        <section class="prose" aria-labelledby="use">
          <h2 id="use">Use these figures</h2>
          <p>
            You're welcome to quote them, in print or online, for free. Please credit "Path to C
            analysis of the EPC register" and link to this page. To link straight to one area, add
            its letters to the end of the address: <strong>#BS</strong> opens Bristol.
          </p>
          <p><a class="button button--secondary" href="${CSV_PATH}" download>Download the figures (CSV)</a></p>
        </section>

        <section class="prose" aria-labelledby="all">
          <h2 id="all">Every area</h2>
          <p>
            Each figure is a share of all the area's rentals in our data, so "likely" and
            "unlikely" add up to "below C".
          </p>
${fullTable(profile, plans, rows)}
        </section>
      </article>
      <!-- contents -->
      </div>
${FOOT}`;
}
