"""The gas boiler guide's figures."""

from __future__ import annotations

import pandas as pd
import pytest

from pathtoc.gas_boilers import has_boiler, has_gas_boiler, profile
from pathtoc.study import rental_snapshots

GAS = "Boiler and radiators, mains gas"
STORAGE = "Electric storage heaters"


@pytest.mark.parametrize(
    ("heating", "expected"),
    [
        (GAS, True),
        ("BOILER AND UNDERFLOOR HEATING, MAINS GAS", True),
        ("Air source heat pump, radiators, electric; Boiler and radiators, mains gas", True),
        ("Boiler and radiators, oil", False),
        # Two separate systems: an oil boiler, and a gas fire.
        ("Boiler and radiators, oil; Room heaters, mains gas", False),
        ("Community scheme", False),
        (None, False),
    ],
)
def test_has_gas_boiler(heating: str | None, expected: bool) -> None:
    assert has_gas_boiler(pd.Series([heating], dtype=object)).tolist() == [expected]


def test_oil_is_the_fuel_not_part_of_the_word_boiler() -> None:
    heating = pd.Series(
        [GAS, "Boiler and radiators, oil", "Boiler and radiators, LPG", "Boiler, electric"]
    )
    assert has_boiler(heating, "oil").tolist() == [False, True, False, False]
    assert has_boiler(heating, "LPG").tolist() == [False, False, True, False]


def _home(number: str, heating: str, sap: float, kind: str = "Mid-terrace house") -> dict:
    return {
        "certificate_number": number,
        "tenure": "rented-private",
        "current_methodology": True,
        "dwelling_type": kind,
        "construction_age_band": "B",
        "main_heating": heating,
        "sap_current": sap,
        "lodged_on": "2026-03-01",
        "n_steps": 1,
    }


def _step(number: str, measure: str = "solar_pv", sequence: int = 1) -> dict:
    return {
        "certificate_number": number,
        "sequence": sequence,
        "improvement_number": 34,
        "measure_id": measure,
        "sap_after": 70.0,
        "uplift": 5.0,
        "cost_low": 3000.0,
        "cost_high": 5000.0,
    }


CERTS = pd.DataFrame(
    [
        _home("G1", GAS, 75),
        _home("G2", GAS, 69),
        _home("G3", GAS, 66),
        _home("G4", GAS, 50),
        _home("E1", STORAGE, 80),
        _home("E2", STORAGE, 60),
        # Too few flats without gas to publish, so flats are left out of the comparison.
        _home("F1", GAS, 72, "Top-floor flat"),
        _home("F2", GAS, 72, "Top-floor flat"),
        _home("F3", STORAGE, 72, "Top-floor flat"),
        # Not a private rental, and not on today's methodology.
        {**_home("O1", GAS, 40), "tenure": "owner-occupied"},
        {**_home("X1", GAS, 40), "current_methodology": False},
    ]
)


def test_profile_compares_gas_boilers_with_other_heating() -> None:
    steps = pd.DataFrame([_step("G3"), _step("G4"), _step("E2"), _step("O1")])
    result = profile(CERTS, steps, min_homes=2)
    assert result["rentals"] == 6
    assert result["cOrAboveShare"] == round(4 / 6, 4)
    assert result["shareOfRentals"] == round(6 / 9, 4)
    assert result["otherHeating"] == {"rentals": 3, "cOrAboveShare": round(2 / 3, 4)}
    assert result["otherBoilers"] == []  # no oil or LPG homes here
    assert result["belowC"] == 2
    assert result["bandDShareOfBelowC"] == 0.5
    assert result["medianPointsShort"] == 11  # 3 and 19 points short
    assert result["nearlyThereShare"] == 0.5
    assert result["types"] == [
        {
            "group": "terraced-house",
            "rentals": 4,
            "cOrAboveShare": 0.5,
            "otherHeating": {"rentals": 2, "cOrAboveShare": 0.5},
        }
    ]
    assert result["eras"] == [{"era": "1900-1929", "rentals": 6, "cOrAboveShare": round(4 / 6, 4)}]
    # Only the two gas-heated homes below C count towards the recommendations.
    assert result["recommendations"] == [
        {
            "measure": "solar_pv",
            "shareOfBelowC": 1.0,
            "medianUplift": 5.0,
            "medianCostMid": 4000.0,
        }
    ]


def test_snapshots_flag_gas_boilers_and_carry_no_identifiers() -> None:
    steps = pd.DataFrame(
        [
            _step("G3", "floor_insulation", sequence=2),
            _step("G3", sequence=1),
            _step("G4"),
            _step("E2"),
            _step("G1"),
        ]
    )
    snapshots = rental_snapshots(CERTS, steps, limit=10)
    by_sap = {s["sapCurrent"]: s for s in snapshots}
    assert {sap: s["gasBoiler"] for sap, s in by_sap.items()} == {66: True, 50: True, 60: False}
    assert [r["measureId"] for r in by_sap[66]["recommendations"]] == [
        "solar_pv",
        "floor_insulation",
    ]
    assert not any("ertificate" in key for s in snapshots for key in s)
