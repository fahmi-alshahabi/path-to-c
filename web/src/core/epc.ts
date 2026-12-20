import { formatAddressParts } from "./address";
import { type Band, isBand, sapToBand } from "./bands";
import { MEASURES, type MeasureId, measureForImprovementNumber, measureForText } from "./measures";
import { type CostRange, parseIndicativeCost } from "./money";

/**
 * Normalises a certificate from the GOV.UK "Get energy performance of buildings data" API
 * (JSON, snake_case, schema-dependent) into the small, stable shape the planner uses.
 * Everything is defensive: older schemas omit or rename fields.
 */

export interface Recommendation {
  /** 1-based order on the certificate. */
  sequence: number;
  improvementNumber: number | null;
  measureId: MeasureId;
  title: string;
  indicativeCost: CostRange | null;
  typicalSavingGbpPerYear: number | null;
  /** SAP rating after this and all earlier steps (cumulative), as printed on the EPC. */
  sapAfter: number | null;
  /** SAP points added by this step in the certificate's sequence. */
  upliftInSequence: number | null;
}

export type Tenure = "owner-occupied" | "rented-social" | "rented-private" | "unknown";

export interface PropertySnapshot {
  certificateNumber: string | null;
  address: string | null;
  postcode: string | null;
  uprn: string | null;
  lodgedOn: string | null;
  sapCurrent: number;
  sapPotential: number | null;
  bandCurrent: Band;
  dwellingType: string | null;
  floorAreaM2: number | null;
  tenure: Tenure;
  mainsGas: boolean | null;
  features: {
    walls: string | null;
    roof: string | null;
    floor: string | null;
    windows: string | null;
    mainHeating: string | null;
    heatingControls: string | null;
    hotWater: string | null;
    lighting: string | null;
    secondaryHeating: string | null;
  };
  methodology: {
    schemaType: string | null;
    sapVersion: number | null;
    /** RdSAP 10 / SAP 10.x: the methodology new EPCs are produced under today. */
    isCurrentMethodology: boolean;
  };
  recommendations: Recommendation[];
}

export class CertificateParseError extends Error {
  override name = "CertificateParseError";
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function str(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function first(obj: Json, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null) return obj[key];
  }
  return undefined;
}

/** Reads `{ description: { value } }`, `{ description: "..." }` or arrays of either. */
function describe(value: unknown): string | null {
  const items = Array.isArray(value) ? value : [value];
  const texts: string[] = [];
  for (const item of items) {
    if (!isObject(item)) {
      const s = str(item);
      if (s) texts.push(s);
      continue;
    }
    const d = item.description;
    const text = isObject(d) ? str(d.value) : str(d);
    if (text && !texts.includes(text)) texts.push(text);
  }
  return texts.length > 0 ? texts.join("; ") : null;
}

function isoDate(value: unknown): string | null {
  const s = str(value);
  if (!s) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  return match?.[1] ?? null;
}

function tenureFrom(value: unknown): Tenure {
  const s = str(value)?.toLowerCase();
  if (!s) return "unknown";
  if (s === "1" || s.includes("owner")) return "owner-occupied";
  if (s === "2" || s.includes("social")) return "rented-social";
  if (s === "3" || s.includes("private")) return "rented-private";
  return "unknown";
}

function parseRecommendations(raw: unknown, sapCurrent: number): Recommendation[] {
  if (!Array.isArray(raw)) return [];
  const rows = raw
    .filter(isObject)
    .map((item, index) => {
      const details = isObject(item.improvement_details) ? item.improvement_details : {};
      const texts = isObject(details.improvement_texts) ? details.improvement_texts : {};
      const improvementNumber = num(
        first(details, ["improvement_number"]) ?? first(item, ["improvement_number"]),
      );
      const freeText =
        str(first(texts, ["improvement_summary", "improvement_description"])) ??
        str(
          first(item, [
            "improvement_summary_text",
            "improvement_summary",
            "improvement_descr_text",
          ]),
        );
      let measureId = measureForImprovementNumber(improvementNumber);
      if (measureId === "other") measureId = measureForText(freeText);
      return {
        sequence: num(item.sequence) ?? index + 1,
        improvementNumber,
        measureId,
        title: measureId === "other" && freeText ? freeText : MEASURES[measureId].name,
        indicativeCost: parseIndicativeCost(
          first(item, ["indicative_cost", "indicative_cost_text"]),
        ),
        // Live API: { value, currency }; older exports: a bare number.
        typicalSavingGbpPerYear: isObject(item.typical_saving)
          ? num(item.typical_saving.value)
          : num(item.typical_saving),
        sapAfter: num(first(item, ["energy_performance_rating", "energy_rating_after"])),
        upliftInSequence: null as number | null,
      };
    })
    .sort((a, b) => a.sequence - b.sequence);

  let previous: number | null = sapCurrent;
  for (const row of rows) {
    row.upliftInSequence =
      row.sapAfter !== null && previous !== null ? row.sapAfter - previous : null;
    previous = row.sapAfter;
  }
  return rows;
}

/**
 * True for certificates produced under today's methodology (SAP 10.x / RdSAP 10).
 * RdSAP-Schema-20 certificates use the older SAP 9.94 method; RdSAP 10 arrived with
 * schema 21. New-build SAP-Schema-19.x certificates use SAP 10.x.
 */
export function currentMethodology(sapVersion: number | null, schemaType: string | null): boolean {
  if (sapVersion !== null) return sapVersion >= 10;
  const rdsap = /^RdSAP-Schema-(\d+)/.exec(schemaType ?? "");
  if (rdsap?.[1]) return Number(rdsap[1]) >= 21;
  const sap = /^SAP-Schema-(\d+)/.exec(schemaType ?? "");
  if (sap?.[1]) return Number(sap[1]) >= 19;
  return false;
}

function formatAddress(obj: Json): string | null {
  const text = formatAddressParts(
    ["address_line_1", "address_line_2", "address_line_3", "address_line_4", "post_town"].map(
      (key) => str(obj[key]),
    ),
  );
  return text === "" ? null : text;
}

export function normaliseCertificate(input: unknown, certificateNumber?: string): PropertySnapshot {
  const root = isObject(input) && isObject(input.data) ? input.data : input;
  if (!isObject(root)) throw new CertificateParseError("Certificate payload is not an object");

  const sapCurrent = num(
    first(root, ["energy_rating_current", "current_energy_efficiency", "current_energy_rating"]),
  );
  if (sapCurrent === null) {
    throw new CertificateParseError("Certificate has no current energy efficiency rating");
  }
  const bandRaw = str(first(root, ["current_energy_efficiency_band", "current_energy_band"]));
  const sapVersion = num(root.sap_version);
  const schemaType = str(root.schema_type);
  const isCurrentMethodology = currentMethodology(sapVersion, schemaType);
  const mainsGasRaw = isObject(root.sap_energy_source)
    ? str(root.sap_energy_source.mains_gas)
    : null;

  return {
    certificateNumber:
      certificateNumber ??
      str(first(root, ["certificate_number", "rrn", "report_reference_number"])),
    address: formatAddress(root),
    postcode: str(root.postcode),
    uprn: str(root.uprn),
    lodgedOn: isoDate(first(root, ["registration_date", "lodgement_date", "inspection_date"])),
    sapCurrent,
    sapPotential: num(first(root, ["energy_rating_potential", "potential_energy_efficiency"])),
    bandCurrent:
      bandRaw && isBand(bandRaw.toUpperCase())
        ? (bandRaw.toUpperCase() as Band)
        : sapToBand(sapCurrent),
    dwellingType: str(first(root, ["dwelling_type", "property_type_description"])),
    floorAreaM2: num(root.total_floor_area),
    tenure: tenureFrom(root.tenure),
    mainsGas: mainsGasRaw === null ? null : mainsGasRaw.toUpperCase() === "Y",
    features: {
      walls: describe(root.walls),
      roof: describe(root.roofs ?? root.roof),
      floor: describe(root.floors ?? root.floor),
      windows: describe(root.window ?? root.windows),
      mainHeating: describe(root.main_heating),
      heatingControls: describe(root.main_heating_controls),
      hotWater: describe(root.hot_water),
      lighting: describe(root.lighting),
      secondaryHeating: describe(root.secondary_heating),
    },
    methodology: { schemaType, sapVersion, isCurrentMethodology },
    recommendations: parseRecommendations(root.suggested_improvements, sapCurrent),
  };
}
