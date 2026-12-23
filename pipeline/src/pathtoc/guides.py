"""Aggregates for the property-type guides (``/guides/...`` on the site).

Private rentals on today's methodology are grouped by property type and construction era.
Only aggregates with at least ``MIN_HOMES`` homes are published; nothing here identifies
a home.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

MIN_HOMES = 100

GROUP_ORDER = [
    "terraced-house",
    "semi-detached-house",
    "detached-house",
    "flat",
    "maisonette",
    "bungalow",
]

# RdSAP construction age bands (England and Wales) grouped into eras a landlord recognises.
ERA_BY_BAND = {
    "A": "before-1900",
    "B": "1900-1929",
    "C": "1930-1949",
    "D": "1950-1975",
    "E": "1950-1975",
    "F": "1976-1990",
    "G": "1976-1990",
    **{band: "1991-onwards" for band in "HIJKLM"},
}
ERA_ORDER = ["before-1900", "1900-1929", "1930-1949", "1950-1975", "1976-1990", "1991-onwards"]


# First match wins: "Mid-terrace bungalow" is a bungalow, not a terraced house.
_GROUP_RULES: list[tuple[str, str]] = [
    ("maisonette", "maisonette"),
    ("flat", "flat"),
    ("bungalow", "bungalow"),
    ("terrace house", "terraced-house"),
    ("semi detached house", "semi-detached-house"),
    ("detached house", "detached-house"),
]


def dwelling_group(dwelling_type: object) -> str | None:
    """'Mid-terrace house' → 'terraced-house'. Park homes and Welsh-only labels → None."""
    t = str(dwelling_type or "").strip().lower().replace("-", " ")
    return next((group for needle, group in _GROUP_RULES if needle in t), None)


def era(age_band: object) -> str | None:
    return ERA_BY_BAND.get(str(age_band or "").strip().upper())


def _rating_stats(sap: pd.Series) -> dict[str, Any]:
    return {
        "rentals": len(sap),
        "belowCShare": round(float((sap < 69).mean()), 4),
        "medianSap": float(np.median(sap)),
    }


def recommendation_stats(
    recs: pd.DataFrame, n_below: int, min_homes: int = MIN_HOMES
) -> list[dict[str, Any]]:
    """Each measure recommended to the homes in ``recs`` (all below C), most common first."""
    measures: list[dict[str, Any]] = []
    for measure, g in recs.dropna(subset=["uplift"]).groupby("measure_id"):
        homes_with = g["certificate_number"].nunique()
        if measure == "other" or homes_with < min_homes:
            continue
        cost_mid = ((g["cost_low"] + g["cost_high"]) / 2).median()
        measures.append(
            {
                "measure": str(measure),
                "shareOfBelowC": round(homes_with / max(1, n_below), 4),
                "medianUplift": float(np.median(g["uplift"])),
                "medianCostMid": None if pd.isna(cost_mid) else float(cost_mid),
            }
        )
    measures.sort(key=lambda m: -m["shareOfBelowC"])
    return measures


def profile(
    certs: pd.DataFrame, steps: pd.DataFrame, min_homes: int = MIN_HOMES
) -> list[dict[str, Any]]:
    rentals = certs[
        (certs["tenure"] == "rented-private") & certs["current_methodology"].astype(bool)
    ].copy()
    rentals["group"] = rentals["dwelling_type"].map(dwelling_group)
    rentals["era"] = rentals["construction_age_band"].map(era)
    below = rentals[rentals["sap_current"] < 69]
    recs = steps.merge(below[["certificate_number", "group"]], on="certificate_number", how="inner")

    out: list[dict[str, Any]] = []
    for group in GROUP_ORDER:
        homes = rentals[rentals["group"] == group]
        if len(homes) < min_homes:
            continue
        eras = []
        for name in ERA_ORDER:
            in_era = homes[homes["era"] == name]
            if len(in_era) >= min_homes:
                eras.append({"era": name, **_rating_stats(in_era["sap_current"])})
        n_below = int((below["group"] == group).sum())
        out.append(
            {
                "group": group,
                **_rating_stats(homes["sap_current"]),
                "belowC": n_below,
                "eras": eras,
                "recommendations": recommendation_stats(
                    recs[recs["group"] == group], n_below, min_homes
                ),
            }
        )
    return out


def run(certs: pd.DataFrame, steps: pd.DataFrame, out_path: Path) -> int:
    groups = profile(certs, steps)
    out_path.write_text(json.dumps(groups, indent=2) + "\n", newline="\n")
    return len(groups)
