"""Property-type and era grouping for the guides."""

from __future__ import annotations

import pandas as pd
import pytest

from pathtoc.guides import dwelling_group, era, profile


@pytest.mark.parametrize(
    ("dwelling_type", "expected"),
    [
        ("Mid-terrace house", "terraced-house"),
        ("End-terrace house", "terraced-house"),
        ("Semi-detached house", "semi-detached-house"),
        ("Detached house", "detached-house"),
        ("Top-floor flat", "flat"),
        ("Basement flat", "flat"),
        ("Ground-floor maisonette", "maisonette"),
        ("Semi-detached bungalow", "bungalow"),
        ("Mid-terrace bungalow", "bungalow"),
        ("Park home", None),
        (None, None),
    ],
)
def test_dwelling_group(dwelling_type: str | None, expected: str | None) -> None:
    assert dwelling_group(dwelling_type) == expected


@pytest.mark.parametrize(
    ("band", "expected"),
    [("A", "before-1900"), ("e", "1950-1975"), ("M", "1991-onwards"), ("NR", None), (None, None)],
)
def test_era(band: str | None, expected: str | None) -> None:
    assert era(band) == expected


def test_profile_groups_rentals_and_counts_recommendations() -> None:
    certs = pd.DataFrame(
        [
            {
                "certificate_number": f"T{i}",
                "tenure": "rented-private",
                "current_methodology": True,
                "dwelling_type": "Mid-terrace house",
                "construction_age_band": "A" if i < 3 else "B",
                "sap_current": 60.0 if i < 4 else 75.0,
            }
            for i in range(5)
        ]
        + [
            # Owner-occupied and old-methodology homes are left out.
            {
                "certificate_number": "O1",
                "tenure": "owner-occupied",
                "current_methodology": True,
                "dwelling_type": "Mid-terrace house",
                "construction_age_band": "A",
                "sap_current": 40.0,
            },
            {
                "certificate_number": "X1",
                "tenure": "rented-private",
                "current_methodology": False,
                "dwelling_type": "Mid-terrace house",
                "construction_age_band": "A",
                "sap_current": 40.0,
            },
        ]
    )
    steps = pd.DataFrame(
        [
            {
                "certificate_number": f"T{i}",
                "measure_id": "solar_pv",
                "uplift": 5.0,
                "cost_low": 3000.0,
                "cost_high": 5000.0,
            }
            for i in range(4)
        ]
        + [
            {
                "certificate_number": "T0",
                "measure_id": "loft_insulation",
                "uplift": 2.0,
                "cost_low": 100.0,
                "cost_high": 300.0,
            }
        ]
    )
    [terraced] = profile(certs, steps, min_homes=1)
    assert terraced["group"] == "terraced-house"
    assert terraced["rentals"] == 5
    assert terraced["belowC"] == 4
    assert terraced["belowCShare"] == pytest.approx(0.8)
    assert [e["era"] for e in terraced["eras"]] == ["before-1900", "1900-1929"]
    assert terraced["eras"][0]["belowCShare"] == 1.0
    pv, loft = terraced["recommendations"]
    assert (pv["measure"], pv["shareOfBelowC"], pv["medianCostMid"]) == ("solar_pv", 1.0, 4000.0)
    assert (loft["measure"], loft["shareOfBelowC"]) == ("loft_insulation", 0.25)
    # Groups below the publication threshold are dropped entirely.
    assert profile(certs, steps, min_homes=10) == []
