"""Before/after certificate pairs for backtesting the planner against real outcomes.

A pair is two consecutive RdSAP 10 certificates of the same home: same UPRN, floor area
within 5%, same dwelling type, lodged at least 14 days apart. The second certificate's
recommendations must be a strict subset of the first's. The recommendations that
disappeared are taken as the works done in between, and the second certificate's rating
is the outcome the planner should have predicted from the first.

Two flags make the test stricter:

* ``clean``: no recorded feature changed apart from those the installed measures touch
  (cavity wall insulation may change the walls description, but not the roof).
* ``confirmed``: every installed measure that has a recorded feature changed it.

The export carries no UPRNs, addresses, postcodes or dates; the TypeScript backtest
(``web/scripts/backtest.ts``) runs the production planner over it.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

from pathtoc.study import FEATURES, MIN_DAYS_APART, _opt, _recommendation, load

HEATING = {"main_heating", "heating_controls", "hot_water", "secondary_heating"}
TOUCHES: dict[str, frozenset[str]] = {
    "loft_insulation": frozenset({"roof"}),
    "flat_roof_insulation": frozenset({"roof"}),
    "room_in_roof_insulation": frozenset({"roof"}),
    "cavity_wall_insulation": frozenset({"walls"}),
    "solid_wall_insulation": frozenset({"walls"}),
    "floor_insulation": frozenset({"floor"}),
    "double_glazing": frozenset({"windows"}),
    "secondary_glazing": frozenset({"windows"}),
    "condensing_boiler": frozenset(HEATING),
    "heat_pump": frozenset(HEATING),
    "storage_heaters": frozenset(HEATING),
    "biomass_heating": frozenset(HEATING),
    "warm_air_unit": frozenset(HEATING),
    "heating_controls": frozenset({"heating_controls"}),
    "low_energy_lighting": frozenset({"lighting"}),
    "hot_water_cylinder_insulation": frozenset({"hot_water"}),
    "hot_water_cylinder_thermostat": frozenset({"hot_water"}),
    "solar_water_heating": frozenset({"hot_water"}),
    "shower_heat_recovery": frozenset({"hot_water"}),
    "flue_gas_heat_recovery": frozenset({"hot_water", "main_heating"}),
}
CHECKED = [f for f in FEATURES if f != "dwelling_type"]


def recommendation_sets(steps: pd.DataFrame) -> pd.Series:
    """Per certificate, the set of recommended improvement numbers."""
    numbered = steps.dropna(subset=["improvement_number"])
    return numbered.groupby("certificate_number")["improvement_number"].agg(
        lambda s: frozenset(int(x) for x in s)
    )


def change_flags(
    before: dict[str, Any], after: dict[str, Any], measures: list[str]
) -> tuple[bool, bool]:
    """(clean, confirmed) for one pair, given the installed measures."""
    changed = {f for f in CHECKED if str(before.get(f)) != str(after.get(f))}
    allowed = frozenset().union(*(TOUCHES.get(m, frozenset()) for m in measures))
    clean = changed <= allowed
    confirmed = all(not TOUCHES.get(m) or bool(TOUCHES[m] & changed) for m in measures)
    return clean, confirmed


def find_pairs(certs: pd.DataFrame, steps: pd.DataFrame) -> list[dict[str, Any]]:
    """Address-free before/after pairs where some recommendations were installed."""
    current = certs[certs["current_methodology"].astype(bool)].dropna(subset=["uprn", "lodged_on"])
    sets = recommendation_sets(steps)
    df = current.sort_values(["uprn", "lodged_on"]).reset_index(drop=True)
    nxt = df.groupby("uprn").shift(-1)
    keep = (
        nxt["certificate_number"].notna()
        & ((nxt["lodged_on"] - df["lodged_on"]).dt.days >= MIN_DAYS_APART)
        & (nxt["floor_area_m2"] / df["floor_area_m2"]).between(0.95, 1.05)
        & (df["dwelling_type"] == nxt["dwelling_type"])
    )
    by_cert = {k: g.sort_values("sequence") for k, g in steps.groupby("certificate_number")}
    empty: frozenset[int] = frozenset()
    pairs: list[dict[str, Any]] = []
    for before, after in zip(
        df[keep].to_dict("records"), nxt[keep].to_dict("records"), strict=True
    ):
        r1 = sets.get(before["certificate_number"], empty)
        r2 = sets.get(after["certificate_number"], empty)
        if not r2 < r1:
            continue
        recs = by_cert.get(before["certificate_number"])
        if recs is None or recs["uplift"].isna().any():
            continue
        installed = recs[recs["improvement_number"].isin(r1 - r2)]
        measures = [str(m) for m in installed["measure_id"]]
        clean, confirmed = change_flags(before, after, measures)
        pairs.append(
            {
                "sapBefore": float(before["sap_current"]),
                "sapAfter": float(after["sap_current"]),
                "daysApart": int((after["lodged_on"] - before["lodged_on"]).days),
                "dwellingType": before["dwelling_type"],
                "tenure": before["tenure"],
                "recommendations": [_recommendation(r) for r in recs.to_dict("records")],
                "installedSequences": [int(s) for s in installed["sequence"]],
                "clean": clean,
                "confirmed": confirmed,
                "pvKwpBefore": _opt(before.get("pv_kwp")),
                "pvKwpAfter": _opt(after.get("pv_kwp")),
                "pvBatteryKwhAfter": _opt(after.get("pv_battery_kwh")),
            }
        )
    return pairs


def run(data_dir: Path, years: list[int], out_path: Path) -> dict[str, int]:
    certs, steps = load(data_dir, years)
    pairs = find_pairs(certs, steps)
    out_path.write_text(json.dumps(pairs))
    return {
        "pairs": len(pairs),
        "clean": sum(p["clean"] for p in pairs),
        "clean_and_confirmed": sum(p["clean"] and p["confirmed"] for p in pairs),
    }
