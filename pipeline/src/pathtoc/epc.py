"""Certificate parsing for the offline pipeline.

Mirrors ``web/src/core/epc.ts``: the same fixtures are tested in both languages so the
model is trained on exactly the step uplifts the app later uses.
"""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from pathtoc.costs import parse_indicative_cost
from pathtoc.measures import measure_for


class CertificateParseError(ValueError):
    """The payload is not a usable domestic certificate."""


@dataclass(frozen=True, slots=True)
class Step:
    sequence: int
    improvement_number: int | None
    measure_id: str
    sap_before: float | None
    sap_after: float | None
    uplift: float | None
    cost_low: float | None
    cost_high: float | None


@dataclass(frozen=True, slots=True)
class Certificate:
    certificate_number: str | None
    uprn: str | None
    postcode: str | None
    lodged_on: str | None
    sap_current: float
    sap_potential: float | None
    schema_type: str | None
    sap_version: float | None
    current_methodology: bool
    dwelling_type: str | None
    floor_area_m2: float | None
    tenure: str
    mains_gas: bool | None
    walls: str | None
    main_heating: str | None
    steps: tuple[Step, ...]
    roof: str | None = None
    floor: str | None = None
    windows: str | None = None
    heating_controls: str | None = None
    hot_water: str | None = None
    lighting: str | None = None
    secondary_heating: str | None = None
    construction_age_band: str | None = None
    built_form: str | None = None
    transaction_type: str | None = None

    def feature_signature(self) -> tuple[str | None, ...]:
        """Everything an assessor records about the fabric and systems, for spotting
        repeat certificates of an unchanged home."""
        return (
            self.dwelling_type,
            self.walls,
            self.roof,
            self.floor,
            self.windows,
            self.main_heating,
            self.heating_controls,
            self.hot_water,
            self.lighting,
            self.secondary_heating,
        )

    @property
    def outward_code(self) -> str | None:
        """'BS6 5BH' → 'BS6': coarse enough to publish in aggregates."""
        return self.postcode.split()[0] if self.postcode and " " in self.postcode else None


def _num(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str) and value.strip():
        try:
            return float(value.replace(",", ""))
        except ValueError:
            return None
    return None


def _str(value: Any) -> str | None:
    if isinstance(value, str):
        return value.strip() or None
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return str(int(value)) if float(value).is_integer() else str(value)
    return None


def _first(obj: Mapping[str, Any], keys: Sequence[str]) -> Any:
    for key in keys:
        if obj.get(key) is not None:
            return obj[key]
    return None


def _describe(value: Any) -> str | None:
    items = value if isinstance(value, list) else [value]
    texts: list[str] = []
    for item in items:
        if isinstance(item, Mapping):
            d = item.get("description")
            text = _str(d.get("value")) if isinstance(d, Mapping) else _str(d)
        else:
            text = _str(item)
        if text and text not in texts:
            texts.append(text)
    return "; ".join(texts) if texts else None


def _tenure(value: Any) -> str:
    s = (_str(value) or "").lower()
    if s == "1" or "owner" in s:
        return "owner-occupied"
    if s == "2" or "social" in s:
        return "rented-social"
    if s == "3" or "private" in s:
        return "rented-private"
    return "unknown"


def current_methodology(sap_version: float | None, schema_type: str | None) -> bool:
    """SAP 10.x / RdSAP 10 (RdSAP schema 21+, new-build SAP schema 19+)."""
    if sap_version is not None:
        return sap_version >= 10
    if m := re.match(r"RdSAP-Schema-(\d+)", schema_type or ""):
        return int(m.group(1)) >= 21
    if m := re.match(r"SAP-Schema-(\d+)", schema_type or ""):
        return int(m.group(1)) >= 19
    return False


def _steps(raw: Any, sap_current: float) -> tuple[Step, ...]:
    if not isinstance(raw, list):
        return ()
    rows: list[tuple[int, int | None, str, float | None, tuple[float, float] | None]] = []
    for index, item in enumerate(raw):
        if not isinstance(item, Mapping):
            continue
        details = item.get("improvement_details")
        details = details if isinstance(details, Mapping) else {}
        number = _num(details.get("improvement_number") or item.get("improvement_number"))
        improvement_number = int(number) if number is not None else None
        sequence = _num(item.get("sequence"))
        rows.append(
            (
                int(sequence) if sequence is not None else index + 1,
                improvement_number,
                measure_for(improvement_number),
                _num(_first(item, ["energy_performance_rating", "energy_rating_after"])),
                parse_indicative_cost(_first(item, ["indicative_cost", "indicative_cost_text"])),
            )
        )
    rows.sort(key=lambda r: r[0])

    steps: list[Step] = []
    previous: float | None = sap_current
    for sequence, number, measure, sap_after, cost in rows:
        uplift = sap_after - previous if sap_after is not None and previous is not None else None
        steps.append(
            Step(
                sequence=sequence,
                improvement_number=number,
                measure_id=measure,
                sap_before=previous,
                sap_after=sap_after,
                uplift=uplift,
                cost_low=cost[0] if cost else None,
                cost_high=cost[1] if cost else None,
            )
        )
        previous = sap_after
    return tuple(steps)


def parse_certificate(payload: Any, certificate_number: str | None = None) -> Certificate:
    root = payload.get("data", payload) if isinstance(payload, Mapping) else payload
    if not isinstance(root, Mapping):
        raise CertificateParseError("certificate payload is not an object")
    sap_current = _num(
        _first(
            root, ["energy_rating_current", "current_energy_efficiency", "current_energy_rating"]
        )
    )
    if sap_current is None:
        raise CertificateParseError("certificate has no current energy efficiency rating")
    sap_version = _num(root.get("sap_version"))
    schema_type = _str(root.get("schema_type"))
    lodged = _str(_first(root, ["registration_date", "lodgement_date", "inspection_date"]))
    energy_source = root.get("sap_energy_source")
    mains_gas_raw = (
        _str(energy_source.get("mains_gas")) if isinstance(energy_source, Mapping) else None
    )
    return Certificate(
        certificate_number=certificate_number
        or _str(_first(root, ["certificate_number", "rrn", "report_reference_number"])),
        uprn=_str(root.get("uprn")),
        postcode=_str(root.get("postcode")),
        lodged_on=lodged[:10] if lodged else None,
        sap_current=sap_current,
        sap_potential=_num(
            _first(root, ["energy_rating_potential", "potential_energy_efficiency"])
        ),
        schema_type=schema_type,
        sap_version=sap_version,
        current_methodology=current_methodology(sap_version, schema_type),
        dwelling_type=_str(_first(root, ["dwelling_type", "property_type_description"])),
        floor_area_m2=_num(root.get("total_floor_area")),
        tenure=_tenure(root.get("tenure")),
        mains_gas=None if mains_gas_raw is None else mains_gas_raw.upper() == "Y",
        walls=_describe(root.get("walls")),
        main_heating=_describe(root.get("main_heating")),
        steps=_steps(root.get("suggested_improvements"), sap_current),
        roof=_describe(root.get("roofs", root.get("roof"))),
        floor=_describe(root.get("floors", root.get("floor"))),
        windows=_describe(root.get("windows", root.get("window"))),
        heating_controls=_describe(root.get("main_heating_controls")),
        hot_water=_describe(root.get("hot_water")),
        lighting=_describe(root.get("lighting")),
        secondary_heating=_describe(root.get("secondary_heating")),
        construction_age_band=_age_band(root.get("sap_building_parts")),
        built_form=_str(root.get("built_form")),
        transaction_type=_str(root.get("transaction_type")),
    )


def _age_band(parts: Any) -> str | None:
    if isinstance(parts, list) and parts and isinstance(parts[0], Mapping):
        return _str(parts[0].get("construction_age_band"))
    return None
