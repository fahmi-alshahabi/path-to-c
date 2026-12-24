"""Private rentals below band C in each postcode area (``/insights/areas/`` on the site).

A postcode area is the letters a postcode starts with: "BS" in BS6 5QA. The figures are for
private rentals on today's methodology, with three differences from the national study. Small
local samples are easier to knock off course, and people will quote these one at a time:

* Bulk stock surveys are left out. In one of them, 492 homes around Redhill were assessed in
  a single week, which moved that area's share below C by 18 points.
* Each home counts once, by its latest certificate.
* The few new-build certificates from before ``FIRST_DAY`` are left out, so every home was
  assessed in the same period.

Areas with fewer than ``MIN_RENTALS`` homes are listed without figures. Nothing here
identifies a home.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from pathtoc.gas_boilers import BAND_C, has_gas_boiler
from pathtoc.guides import dwelling_group, era

MIN_RENTALS = 300
FIRST_DAY = "2025-06-15"  # RdSAP 10, today's method for existing homes, began on this day.
STOCK_SURVEY = "14"  # The register's code for "Stock condition survey" on RdSAP certificates.
FLATS = ("flat", "maisonette")
OLDER = ("before-1900", "1900-1929")
ENDS = 10  # How many areas to compare at each end of the table.
SAME_SIZE = 0.9  # Floor areas within 10% can be two assessments of one home.


def postcode_area(outward_code: pd.Series) -> pd.Series:
    """'BS6' → 'BS'. Anything that doesn't start like a postcode → missing."""
    return outward_code.str.extract(r"^([A-Z]{1,2})[0-9]", expand=False)


def one_per_home(rentals: pd.DataFrame) -> pd.DataFrame:
    """Keeps the latest certificate where one home has several.

    Flats sometimes share their building's property number (UPRN), so certificates count as
    one home only when the type and floor area match too. Homes without a number are kept.
    """
    ordered = rentals.sort_values(["lodged_on", "certificate_number"])
    by_number = ordered.groupby("uprn")
    size = by_number["floor_area_m2"]
    one_home = (by_number["dwelling_type"].transform("nunique") <= 1) & (
        size.transform("min") >= SAME_SIZE * size.transform("max")
    )
    return ordered[~(one_home & ordered.duplicated("uprn", keep="last"))]


def local_rentals(certs: pd.DataFrame) -> pd.DataFrame:
    """The homes behind the area figures, with what the comparisons need."""
    rentals = certs[
        (certs["tenure"] == "rented-private")
        & certs["current_methodology"].astype(bool)
        & (pd.to_datetime(certs["lodged_on"]) >= pd.Timestamp(FIRST_DAY))
        & (certs["transaction_type"].astype(str) != STOCK_SURVEY)
    ]
    homes = one_per_home(rentals).copy()
    homes["area"] = postcode_area(homes["outward_code"])
    homes = homes.dropna(subset=["area"])
    homes["below"] = homes["sap_current"] < BAND_C
    homes["group"] = homes["dwelling_type"].map(dwelling_group).fillna("other")
    homes["era"] = homes["construction_age_band"].map(era).fillna("unknown")
    homes["gas"] = has_gas_boiler(homes["main_heating"])
    # The share below C nationally among homes of the same type, age and heating.
    homes["expected"] = homes.groupby(["group", "era", "gas"])["below"].transform("mean")
    homes["week"] = pd.to_datetime(homes["lodged_on"]).dt.to_period("W")
    return homes


def margin(homes: pd.DataFrame) -> float:
    """95% margin on the share below C.

    One landlord's homes are often assessed together and tend to be alike, so this counts
    each week in each postcode district as one group instead of treating homes as independent.
    """
    groups = homes.groupby(["outward_code", "week"])["below"].agg(["sum", "size"])
    n = len(groups)
    if n < 2:
        return 1.0  # One group says nothing about how much groups vary.
    gaps = groups["sum"] - homes["below"].mean() * groups["size"]
    return float(1.96 * math.sqrt((gaps**2).sum() * n / (n - 1)) / len(homes))


def _mix(homes: pd.DataFrame) -> dict[str, Any]:
    return {
        "rentals": len(homes),
        "belowCShare": round(float(homes["below"].mean()), 4),
        "flatShare": round(float(homes["group"].isin(FLATS).mean()), 4),
        "olderShare": round(float(homes["era"].isin(OLDER).mean()), 4),
        "gasBoilerShare": round(float(homes["gas"].mean()), 4),
    }


def profile(
    homes: pd.DataFrame, min_rentals: int = MIN_RENTALS, ends: int = ENDS
) -> dict[str, Any]:
    """Each area's share below C, and what sets the highest and lowest areas apart."""
    published: list[dict[str, Any]] = []
    too_few: list[dict[str, Any]] = []
    for area, group in homes.groupby("area"):
        if len(group) < min_rentals:
            too_few.append({"area": area, "rentals": len(group)})
            continue
        published.append(
            {
                "area": area,
                "rentals": len(group),
                "belowC": int(group["below"].sum()),
                "belowCShare": round(float(group["below"].mean()), 4),
                "margin": round(margin(group), 4),
                "expectedShare": round(float(group["expected"].mean()), 4),
            }
        )
    ranked = [a["area"] for a in sorted(published, key=lambda a: -a["belowCShare"])]

    def together(codes: list[str]) -> dict[str, Any]:
        return {"areas": codes, **_mix(homes[homes["area"].isin(codes)])}

    actual = np.array([a["belowCShare"] for a in published])
    expected = np.array([a["expectedShare"] for a in published])
    return {
        "from": str(homes["lodged_on"].min())[:10],
        "to": str(homes["lodged_on"].max())[:10],
        "minRentals": min_rentals,
        "national": {**_mix(homes), "margin": round(margin(homes), 4)},
        "highest": together(ranked[:ends]),
        "lowest": together(ranked[-ends:]),
        # R squared between the real shares and those expected from each area's mix of homes.
        "explainedByMix": round(float(np.corrcoef(actual, expected)[0, 1] ** 2), 3),
        "areas": published,
        "tooFew": too_few,
    }


def run(homes: pd.DataFrame, out_path: Path) -> list[str]:
    """Writes the figures and returns the codes of the areas that have them."""
    result = profile(homes)
    out_path.write_text(json.dumps(result, indent=2) + "\n", newline="\n")
    return [a["area"] for a in result["areas"]]
