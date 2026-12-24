"""The local figures: private rentals below C in each postcode area."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd
import pytest

from pathtoc.areas import (
    FIRST_DAY,
    STOCK_SURVEY,
    local_rentals,
    margin,
    one_per_home,
    postcode_area,
    profile,
    run,
)
from pathtoc.study import area_planner_inputs

GAS = "Boiler and radiators, mains gas"
MARCH = pd.Timestamp("2026-03-02")


def _home(number: str, outward: str = "BS6", sap: float = 66, **other: Any) -> dict[str, Any]:
    return {
        "certificate_number": number,
        "uprn": f"number-{number}",
        "outward_code": outward,
        "tenure": "rented-private",
        "current_methodology": True,
        "transaction_type": "8",
        "dwelling_type": "Mid-terrace house",
        "floor_area_m2": 80.0,
        "construction_age_band": "B",
        "main_heating": GAS,
        "sap_current": sap,
        "lodged_on": MARCH,
        "n_steps": 1,
        **other,
    }


def _kept(*homes: dict[str, Any]) -> list[str]:
    return sorted(local_rentals(pd.DataFrame(list(homes)))["certificate_number"])


@pytest.mark.parametrize(
    ("outward", "area"),
    [("BS6", "BS"), ("B1", "B"), ("EC1A", "EC"), ("W1A", "W"), ("123", None), (None, None)],
)
def test_postcode_area_is_the_letters_before_the_first_digit(
    outward: str | None, area: str | None
) -> None:
    found = postcode_area(pd.Series([outward], dtype="string"))[0]
    assert (None if pd.isna(found) else found) == area


def test_a_home_assessed_twice_counts_once_by_its_latest_certificate() -> None:
    earlier = _home("A", uprn="1", lodged_on=pd.Timestamp("2025-07-01"))
    later = _home("B", uprn="1", floor_area_m2=84.0)
    assert _kept(later, earlier) == ["B"]


def test_different_flats_with_one_building_number_all_count() -> None:
    homes = pd.DataFrame(
        [
            _home("small", uprn="1", floor_area_m2=35.0),
            _home("large", uprn="1", floor_area_m2=70.0),
            _home("house", uprn="2"),
            _home("flat", uprn="2", dwelling_type="Top-floor flat"),
        ]
    )
    assert len(one_per_home(homes)) == 4


def test_homes_without_a_property_number_all_count() -> None:
    homes = pd.DataFrame([_home("A", uprn=None), _home("B", uprn=None), _home("C")])
    assert len(one_per_home(homes)) == 3


def test_only_recent_private_rentals_outside_bulk_surveys_count() -> None:
    assert _kept(
        _home("kept"),
        _home("first day", lodged_on=pd.Timestamp(FIRST_DAY)),
        _home("day before", lodged_on=pd.Timestamp(FIRST_DAY) - pd.Timedelta(days=1)),
        _home("owner", tenure="owner-occupied"),
        _home("older method", current_methodology=False),
        _home("bulk survey", transaction_type=STOCK_SURVEY),
        _home("no postcode", outward_code=None),
    ) == ["first day", "kept"]


def test_expected_share_comes_from_similar_homes_everywhere() -> None:
    homes = local_rentals(
        pd.DataFrame(
            [
                _home("A", "BS1", 60),
                _home("B", "BA1", 80),
                _home("C", "BS1", 80, dwelling_type="Top-floor flat"),
            ]
        )
    ).set_index("certificate_number")
    assert homes["below"].to_dict() == {"A": True, "B": False, "C": False}
    # Half of the two houses are below C, and the only flat isn't.
    assert homes["expected"].to_dict() == {"A": 0.5, "B": 0.5, "C": 0.0}


def test_margin_is_wider_when_homes_assessed_together_are_alike() -> None:
    below = [True, False] * 100
    week = [i // 10 for i in range(200)]
    mixed = pd.DataFrame({"outward_code": "BS6", "week": week, "below": below})
    alike = mixed.assign(below=[w % 2 == 0 for w in week])
    assert mixed["below"].mean() == alike["below"].mean() == 0.5
    assert margin(mixed) < 0.01
    assert 0.2 < margin(alike) < 0.25


def test_margin_matches_the_usual_formula_for_homes_assessed_apart() -> None:
    homes = pd.DataFrame(
        {"outward_code": "BS6", "week": range(1000), "below": [i % 10 < 3 for i in range(1000)]}
    )
    assert margin(homes) == pytest.approx(1.96 * (0.3 * 0.7 / 1000) ** 0.5, rel=0.01)


def test_one_group_of_homes_says_nothing_about_the_margin() -> None:
    assert (
        margin(pd.DataFrame({"outward_code": "BS6", "week": [1, 1], "below": [True, False]})) == 1
    )


def _areas() -> pd.DataFrame:
    """Four of five below C in Carlisle, two of five in Bristol, none in Slough, one lone home."""
    return local_rentals(
        pd.DataFrame(
            [
                *(_home(f"CA{i}", "CA1", 60 if i < 4 else 75) for i in range(5)),
                *(_home(f"BS{i}", "BS6", 60 if i < 2 else 75) for i in range(5)),
                *(_home(f"SL{i}", "SL1", 75, dwelling_type="Top-floor flat") for i in range(5)),
                _home("LD0", "LD1", 60),
            ]
        )
    )


def test_profile_ranks_areas_and_lists_those_with_too_few_homes() -> None:
    result = profile(_areas(), min_rentals=5, ends=1)
    assert [(a["area"], a["belowC"], a["belowCShare"]) for a in result["areas"]] == [
        ("BS", 2, 0.4),
        ("CA", 4, 0.8),
        ("SL", 0, 0.0),
    ]
    assert result["tooFew"] == [{"area": "LD", "rentals": 1}]
    assert result["highest"]["areas"] == ["CA"]
    assert result["lowest"]["areas"] == ["SL"]
    assert result["lowest"]["flatShare"] == 1
    # The national figure covers every home, including those in areas with too few to publish.
    assert result["national"]["rentals"] == 16
    assert result["national"]["belowCShare"] == round(7 / 16, 4)
    assert (result["from"], result["to"]) == ("2026-03-02", "2026-03-02")


def test_run_writes_the_figures_and_returns_the_areas_that_have_them(tmp_path: Path) -> None:
    homes = pd.concat([_areas()] * 60, ignore_index=True)
    assert run(homes, tmp_path / "areas.json") == ["BS", "CA", "SL"]
    written = json.loads((tmp_path / "areas.json").read_text())
    assert written["tooFew"] == [{"area": "LD", "rentals": 60}]


def test_planner_gets_every_below_c_home_in_the_published_areas() -> None:
    steps = pd.DataFrame(
        [
            {
                "certificate_number": "CA0",
                "sequence": 1,
                "improvement_number": 34,
                "measure_id": "solar_pv",
                "sap_after": 70.0,
                "uplift": 5.0,
                "cost_low": 3000.0,
                "cost_high": 5000.0,
            }
        ]
    )
    inputs = area_planner_inputs(_areas(), steps, ["BS", "CA", "SL"])
    assert {code: len(homes) for code, homes in inputs.items()} == {"BS": 2, "CA": 4, "SL": 0}
    # Homes with no recommendations stay in, because the planner can't get them to C.
    assert sorted(len(h["recommendations"]) for h in inputs["CA"]) == [0, 0, 0, 1]
    # Nothing exported says which home it is.
    assert set(inputs["CA"][0]) == {
        "sapCurrent",
        "lodgedOn",
        "dwellingType",
        "group",
        "era",
        "gasBoiler",
        "recommendations",
    }
