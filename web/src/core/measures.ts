import type { CostRange } from "./money";

/**
 * Measure catalogue. Groups the ~65 RdSAP "improvement numbers" that appear on EPC
 * recommendations into the families a landlord actually reasons about.
 *
 * Improvement-number titles come from the EPB register's public text file
 * (communitiesuk/epb-frontend, locales/en.yml, MIT licence).
 */

export type MeasureId =
  | "loft_insulation"
  | "flat_roof_insulation"
  | "room_in_roof_insulation"
  | "cavity_wall_insulation"
  | "solid_wall_insulation"
  | "party_wall_insulation"
  | "floor_insulation"
  | "draught_proofing"
  | "double_glazing"
  | "secondary_glazing"
  | "insulated_doors"
  | "hot_water_cylinder_insulation"
  | "hot_water_cylinder_thermostat"
  | "heating_controls"
  | "condensing_boiler"
  | "heat_pump"
  | "storage_heaters"
  | "biomass_heating"
  | "warm_air_unit"
  | "micro_chp"
  | "flue_gas_heat_recovery"
  | "shower_heat_recovery"
  | "low_energy_lighting"
  | "solar_water_heating"
  | "solar_pv"
  | "wind_turbine"
  | "other";

export type MeasureCategory =
  | "insulation"
  | "windows_doors"
  | "heating"
  | "hot_water"
  | "renewables"
  | "lighting";

export type Consent = "tenant" | "freeholder" | "planning";

export interface MeasureDef {
  id: MeasureId;
  name: string;
  category: MeasureCategory;
  /** Installing fossil-fuel heating does not count towards the £10,000 cap. */
  fossilFuelHeating: boolean;
  /** Landlords may decline solid wall insulation via the SWI exemption. */
  solidWallInsulation: boolean;
  /** Only one measure from the same group can be in a plan. */
  exclusiveGroup?: "main_heating" | "glazing";
  disruption: "low" | "medium" | "high";
  /** Consents that commonly apply; shown as prompts, never as legal advice. */
  commonConsents: Consent[];
  /**
   * Fallback installed-cost range in 2026 £ for a typical home, used only when the EPC
   * gives no indicative cost. See docs/METHODOLOGY.md#costs.
   */
  fallbackCost: CostRange;
  /** Short, plain-English explanation shown in the plan. */
  blurb: string;
  grantHint?: string;
}

const M = (def: MeasureDef): MeasureDef => def;

export const MEASURES: Readonly<Record<MeasureId, MeasureDef>> = {
  loft_insulation: M({
    id: "loft_insulation",
    name: "Loft insulation to 270 mm",
    category: "insulation",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: [],
    fallbackCost: { low: 400, high: 900 },
    blurb: "Topping up loft insulation is usually the cheapest SAP point you can buy.",
    grantHint: "Often funded under the Warm Homes: Local Grant if your tenant is eligible.",
  }),
  flat_roof_insulation: M({
    id: "flat_roof_insulation",
    name: "Flat roof or sloping ceiling insulation",
    category: "insulation",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "medium",
    commonConsents: ["freeholder"],
    fallbackCost: { low: 850, high: 1500 },
    blurb: "Best done when the roof covering is being replaced anyway.",
  }),
  room_in_roof_insulation: M({
    id: "room_in_roof_insulation",
    name: "Room-in-roof insulation",
    category: "insulation",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "medium",
    commonConsents: ["tenant"],
    fallbackCost: { low: 1500, high: 2700 },
    blurb: "Insulates loft conversions and attic rooms, which lose a lot of heat.",
  }),
  cavity_wall_insulation: M({
    id: "cavity_wall_insulation",
    name: "Cavity wall insulation",
    category: "insulation",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: ["freeholder"],
    fallbackCost: { low: 600, high: 1500 },
    blurb: "Injected from outside in a day. Use an installer with a CIGA guarantee.",
    grantHint: "Often funded under the Warm Homes: Local Grant if your tenant is eligible.",
  }),
  solid_wall_insulation: M({
    id: "solid_wall_insulation",
    name: "Solid wall insulation (internal or external)",
    category: "insulation",
    fossilFuelHeating: false,
    solidWallInsulation: true,
    disruption: "high",
    commonConsents: ["tenant", "planning", "freeholder"],
    fallbackCost: { low: 7000, high: 15000 },
    blurb:
      "Big rating gains but expensive and disruptive. Landlords can choose not to fit it and register a solid wall insulation exemption.",
  }),
  party_wall_insulation: M({
    id: "party_wall_insulation",
    name: "Party wall insulation",
    category: "insulation",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: ["freeholder"],
    fallbackCost: { low: 300, high: 600 },
    blurb: "Fills the cavity in a wall shared with a neighbour.",
  }),
  floor_insulation: M({
    id: "floor_insulation",
    name: "Floor insulation",
    category: "insulation",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "medium",
    commonConsents: ["tenant"],
    fallbackCost: { low: 800, high: 3000 },
    blurb: "Suspended timber floors are much cheaper to insulate than solid floors.",
  }),
  draught_proofing: M({
    id: "draught_proofing",
    name: "Draught proofing",
    category: "insulation",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: [],
    fallbackCost: { low: 80, high: 150 },
    blurb: "Cheap and quick; worth doing in almost every plan.",
  }),
  double_glazing: M({
    id: "double_glazing",
    name: "Double glazing",
    category: "windows_doors",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    exclusiveGroup: "glazing",
    disruption: "medium",
    commonConsents: ["planning", "freeholder"],
    fallbackCost: { low: 3300, high: 6500 },
    blurb: "Comfortable for tenants, but usually poor value per SAP point.",
  }),
  secondary_glazing: M({
    id: "secondary_glazing",
    name: "Secondary glazing",
    category: "windows_doors",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    exclusiveGroup: "glazing",
    disruption: "low",
    commonConsents: [],
    fallbackCost: { low: 1000, high: 1500 },
    blurb: "A cheaper alternative to new windows, popular in conservation areas.",
  }),
  insulated_doors: M({
    id: "insulated_doors",
    name: "High-performance external doors",
    category: "windows_doors",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: ["freeholder"],
    fallbackCost: { low: 600, high: 1200 },
    blurb: "Small rating gain; worth it if the doors need replacing anyway.",
  }),
  hot_water_cylinder_insulation: M({
    id: "hot_water_cylinder_insulation",
    name: "Hot water cylinder insulation",
    category: "hot_water",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: [],
    fallbackCost: { low: 15, high: 40 },
    blurb: "A jacket costs a few pounds and is fitted in minutes.",
  }),
  hot_water_cylinder_thermostat: M({
    id: "hot_water_cylinder_thermostat",
    name: "Hot water cylinder thermostat or controls",
    category: "hot_water",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: [],
    fallbackCost: { low: 200, high: 400 },
    blurb: "Stops water being heated more than it needs to be.",
  }),
  heating_controls: M({
    id: "heating_controls",
    name: "Heating controls (programmer, thermostat, TRVs)",
    category: "heating",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: [],
    fallbackCost: { low: 350, high: 450 },
    blurb: "Good value: often several SAP points for a few hundred pounds.",
  }),
  condensing_boiler: M({
    id: "condensing_boiler",
    name: "New condensing boiler (gas or oil)",
    category: "heating",
    fossilFuelHeating: true,
    solidWallInsulation: false,
    exclusiveGroup: "main_heating",
    disruption: "medium",
    commonConsents: [],
    fallbackCost: { low: 2200, high: 3500 },
    blurb:
      "Can lift the rating a lot, but spend on fossil-fuel heating does not count towards the £10,000 cost cap.",
  }),
  heat_pump: M({
    id: "heat_pump",
    name: "Air or ground source heat pump",
    category: "heating",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    exclusiveGroup: "main_heating",
    disruption: "high",
    commonConsents: ["planning"],
    fallbackCost: { low: 9000, high: 14000 },
    blurb:
      "Low-carbon heating. On today's EPC its rating effect varies; the Boiler Upgrade Scheme grant does not count towards the cap.",
    grantHint: "Boiler Upgrade Scheme: £7,500 towards an air or ground source heat pump.",
  }),
  storage_heaters: M({
    id: "storage_heaters",
    name: "High heat retention storage heaters",
    category: "heating",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    exclusiveGroup: "main_heating",
    disruption: "medium",
    commonConsents: [],
    fallbackCost: { low: 1200, high: 2400 },
    blurb: "The usual upgrade for flats with old electric storage heaters.",
  }),
  biomass_heating: M({
    id: "biomass_heating",
    name: "Biomass boiler or stove",
    category: "heating",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    exclusiveGroup: "main_heating",
    disruption: "high",
    commonConsents: ["planning"],
    fallbackCost: { low: 7000, high: 13000 },
    blurb: "Rarely practical in rented homes; needs fuel storage and smoke-control approval.",
  }),
  warm_air_unit: M({
    id: "warm_air_unit",
    name: "Replacement warm air unit",
    category: "heating",
    fossilFuelHeating: true,
    solidWallInsulation: false,
    exclusiveGroup: "main_heating",
    disruption: "medium",
    commonConsents: [],
    fallbackCost: { low: 1250, high: 2500 },
    blurb: "Replaces an old ducted warm-air heater.",
  }),
  micro_chp: M({
    id: "micro_chp",
    name: "Micro combined heat and power",
    category: "heating",
    fossilFuelHeating: true,
    solidWallInsulation: false,
    exclusiveGroup: "main_heating",
    disruption: "high",
    commonConsents: [],
    fallbackCost: { low: 10000, high: 15000 },
    blurb: "Uncommon; gas-fired, so it does not count towards the cap.",
  }),
  flue_gas_heat_recovery: M({
    id: "flue_gas_heat_recovery",
    name: "Flue gas heat recovery",
    category: "heating",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: [],
    fallbackCost: { low: 400, high: 900 },
    blurb: "Captures waste heat from a boiler flue; usually fitted with a new boiler.",
  }),
  shower_heat_recovery: M({
    id: "shower_heat_recovery",
    name: "Shower waste-water heat recovery",
    category: "hot_water",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: [],
    fallbackCost: { low: 585, high: 725 },
    blurb: "Pre-warms shower water using heat from the drain.",
  }),
  low_energy_lighting: M({
    id: "low_energy_lighting",
    name: "Low-energy lighting",
    category: "lighting",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: [],
    fallbackCost: { low: 20, high: 80 },
    blurb: "Swap remaining bulbs for LEDs. Tiny cost, small but certain gain.",
  }),
  solar_water_heating: M({
    id: "solar_water_heating",
    name: "Solar water heating",
    category: "renewables",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "medium",
    commonConsents: ["planning", "freeholder"],
    fallbackCost: { low: 4000, high: 6000 },
    blurb: "Usually poor value per SAP point compared with solar PV.",
  }),
  solar_pv: M({
    id: "solar_pv",
    name: "Solar PV panels",
    category: "renewables",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "low",
    commonConsents: ["planning", "freeholder"],
    fallbackCost: { low: 3500, high: 7000 },
    blurb: "Often the biggest single rating jump available without touching the fabric.",
  }),
  wind_turbine: M({
    id: "wind_turbine",
    name: "Wind turbine",
    category: "renewables",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "high",
    commonConsents: ["planning"],
    fallbackCost: { low: 15000, high: 25000 },
    blurb: "Rarely practical for rented homes.",
  }),
  other: M({
    id: "other",
    name: "Other recommended improvement",
    category: "insulation",
    fossilFuelHeating: false,
    solidWallInsulation: false,
    disruption: "medium",
    commonConsents: [],
    fallbackCost: { low: 500, high: 3000 },
    blurb: "An improvement recommended on your certificate that we could not classify.",
  }),
};

/** RdSAP improvement number → measure family. */
const BY_IMPROVEMENT_NUMBER: ReadonlyMap<number, MeasureId> = new Map<number, MeasureId>([
  [1, "hot_water_cylinder_insulation"],
  [2, "hot_water_cylinder_insulation"],
  [3, "hot_water_cylinder_insulation"],
  [4, "hot_water_cylinder_thermostat"],
  [5, "loft_insulation"],
  [6, "cavity_wall_insulation"],
  [7, "solid_wall_insulation"],
  [8, "double_glazing"],
  [9, "secondary_glazing"],
  [10, "draught_proofing"],
  ...[11, 12, 13, 14, 15, 16, 17, 18].map((n): [number, MeasureId] => [n, "heating_controls"]),
  [19, "solar_water_heating"],
  ...[20, 21, 27, 28, 29, 32, 36, 37, 38, 40, 41, 42].map((n): [number, MeasureId] => [
    n,
    "condensing_boiler",
  ]),
  ...[22, 23, 39, 54].map((n): [number, MeasureId] => [n, "biomass_heating"]),
  ...[24, 25, 30, 31, 59, 60, 61, 62].map((n): [number, MeasureId] => [n, "storage_heaters"]),
  [26, "warm_air_unit"],
  [34, "solar_pv"],
  [35, "low_energy_lighting"],
  [44, "wind_turbine"],
  [45, "flat_roof_insulation"],
  [46, "room_in_roof_insulation"],
  [47, "floor_insulation"],
  [48, "insulated_doors"],
  [49, "shower_heat_recovery"],
  [50, "flue_gas_heat_recovery"],
  [51, "heat_pump"],
  [52, "heat_pump"],
  [53, "micro_chp"],
  [55, "solid_wall_insulation"],
  [56, "double_glazing"],
  [57, "floor_insulation"],
  [58, "floor_insulation"],
  [63, "party_wall_insulation"],
  [65, "solid_wall_insulation"],
  [66, "solid_wall_insulation"],
  [70, "hot_water_cylinder_thermostat"],
]);

/**
 * Keyword fallbacks for older certificates that carry free-text recommendations.
 * Order matters: specific heating and renewable phrases are checked before fabric
 * words (e.g. "heat pump with underfloor heating" must not become floor insulation).
 */
const KEYWORDS: ReadonlyArray<[RegExp, MeasureId]> = [
  [/heat pump/i, "heat_pump"],
  [/storage heater/i, "storage_heaters"],
  [/biomass/i, "biomass_heating"],
  [/flue gas/i, "flue_gas_heat_recovery"],
  [/shower|waste.water/i, "shower_heat_recovery"],
  [/solar water/i, "solar_water_heating"],
  [/photovoltaic|solar pv|solar panel/i, "solar_pv"],
  [/wind turbine/i, "wind_turbine"],
  [/cylinder (insulation|jacket)|jacket/i, "hot_water_cylinder_insulation"],
  [/cylinder thermostat|water heating controls/i, "hot_water_cylinder_thermostat"],
  [/heating controls|thermostat|\btrvs?\b/i, "heating_controls"],
  [/condensing|boiler/i, "condensing_boiler"],
  [/loft/i, "loft_insulation"],
  [/flat roof|sloping ceiling/i, "flat_roof_insulation"],
  [/room.in.roof/i, "room_in_roof_insulation"],
  [/party wall/i, "party_wall_insulation"],
  [/\b(internal|external|solid)\b.*\bwall/i, "solid_wall_insulation"],
  [/cavity/i, "cavity_wall_insulation"],
  [/floor/i, "floor_insulation"],
  [/draught/i, "draught_proofing"],
  [/secondary glazing/i, "secondary_glazing"],
  [/glaz|window/i, "double_glazing"],
  [/\bdoors?\b/i, "insulated_doors"],
  [/lighting|\blights?\b|\bbulbs?\b/i, "low_energy_lighting"],
];

export function measureForImprovementNumber(n: number | null | undefined): MeasureId {
  if (n === null || n === undefined) return "other";
  return BY_IMPROVEMENT_NUMBER.get(n) ?? "other";
}

export function measureForText(text: string | null | undefined): MeasureId {
  if (!text) return "other";
  for (const [pattern, id] of KEYWORDS) {
    if (pattern.test(text)) return id;
  }
  return "other";
}

export function getMeasure(id: MeasureId): MeasureDef {
  return MEASURES[id];
}
