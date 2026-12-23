"""Aggregates for the gas boiler guide (``/guides/gas-boiler/`` on the site).

Private rentals on today's methodology with a mains gas boiler, against rentals with any
other heating. Only groups with at least ``MIN_HOMES`` homes are published; nothing here
identifies a home.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

from pathtoc.guides import (
    ERA_ORDER,
    GROUP_ORDER,
    MIN_HOMES,
    dwelling_group,
    era,
    recommendation_stats,
)

BAND_C = 69
BAND_D = 55
NEARLY_THERE = 5


def has_boiler(main_heating: pd.Series, fuel: str) -> pd.Series:
    """Whether a certificate lists a boiler on this fuel, alone or beside other heating.

    Systems are separated by semicolons, so "Boiler and radiators, oil; Room heaters, mains
    gas" is an oil boiler, not a gas one. The fuel is matched as a whole word because "boiler"
    itself contains "oil".
    """
    return main_heating.fillna("").str.contains(rf"boiler[^;]*\b{fuel}\b", case=False, regex=True)


def has_gas_boiler(main_heating: pd.Series) -> pd.Series:
    return has_boiler(main_heating, "mains gas")


def _share_c(homes: pd.DataFrame) -> dict[str, Any]:
    return {
        "rentals": len(homes),
        "cOrAboveShare": round(float((homes["sap_current"] >= BAND_C).mean()), 4),
    }


def profile(certs: pd.DataFrame, steps: pd.DataFrame, min_homes: int = MIN_HOMES) -> dict[str, Any]:
    rentals = certs[
        (certs["tenure"] == "rented-private") & certs["current_methodology"].astype(bool)
    ].copy()
    rentals["group"] = rentals["dwelling_type"].map(dwelling_group)
    rentals["era"] = rentals["construction_age_band"].map(era)
    gas_boiler = has_gas_boiler(rentals["main_heating"])
    gas, other = rentals[gas_boiler], rentals[~gas_boiler]
    below = gas[gas["sap_current"] < BAND_C]
    points_short = BAND_C - below["sap_current"]

    types = []
    for group in GROUP_ORDER:
        homes, rest = gas[gas["group"] == group], other[other["group"] == group]
        if len(homes) >= min_homes and len(rest) >= min_homes:
            types.append({"group": group, **_share_c(homes), "otherHeating": _share_c(rest)})
    eras = []
    for name in ERA_ORDER:
        homes = gas[gas["era"] == name]
        if len(homes) >= min_homes:
            eras.append({"era": name, **_share_c(homes)})

    other_boilers = []
    for fuel in ("oil", "LPG"):
        homes = other[has_boiler(other["main_heating"], fuel)]
        if len(homes) >= min_homes:
            other_boilers.append({"fuel": fuel, **_share_c(homes)})

    recs = steps.merge(below[["certificate_number"]], on="certificate_number", how="inner")
    return {
        **_share_c(gas),
        "shareOfRentals": round(len(gas) / len(rentals), 4),
        "otherHeating": _share_c(other),
        "otherBoilers": other_boilers,
        "belowC": len(below),
        "bandDShareOfBelowC": round(float((below["sap_current"] >= BAND_D).mean()), 4),
        "medianPointsShort": float(points_short.median()),
        "nearlyThereShare": round(float((points_short <= NEARLY_THERE).mean()), 4),
        "types": types,
        "eras": eras,
        "recommendations": recommendation_stats(recs, len(below), min_homes),
    }


def run(certs: pd.DataFrame, steps: pd.DataFrame, out_path: Path) -> dict[str, Any]:
    result = profile(certs, steps)
    out_path.write_text(json.dumps(result, indent=2) + "\n", newline="\n")
    return result
