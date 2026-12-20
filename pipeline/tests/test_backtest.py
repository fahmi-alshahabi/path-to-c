"""Before/after pair detection for the planner backtest."""

from __future__ import annotations

from typing import Any

import pandas as pd

from pathtoc.backtest import change_flags, find_pairs
from pathtoc.study import FEATURES, uplift_slopes

BASE_FEATURES = {f: f"{f} as built" for f in FEATURES}


def cert(number: str, uprn: str, lodged: str, sap: float, **changes: Any) -> dict[str, Any]:
    row: dict[str, Any] = {
        "certificate_number": number,
        "uprn": uprn,
        "lodged_on": pd.Timestamp(lodged),
        "sap_current": sap,
        "current_methodology": True,
        "floor_area_m2": 80.0,
        "tenure": "rented-private",
        "pv_kwp": 0.0,
        "pv_battery_kwh": 0.0,
        **BASE_FEATURES,
        "dwelling_type": "Mid-terrace house",
    }
    row.update(changes)
    return row


def steps_for(number: str, sap: float, recs: list[tuple[int, str, float]]) -> list[dict[str, Any]]:
    rows, before = [], sap
    for sequence, (improvement, measure, uplift) in enumerate(recs, start=1):
        rows.append(
            {
                "certificate_number": number,
                "sequence": sequence,
                "improvement_number": improvement,
                "measure_id": measure,
                "sap_before": before,
                "sap_after": before + uplift,
                "uplift": uplift,
                "cost_low": 100.0,
                "cost_high": 200.0,
            }
        )
        before += uplift
    return rows


LOFT = (5, "loft_insulation", 3.0)
PV = (34, "solar_pv", 6.0)
WALLS = (6, "cavity_wall_insulation", 4.0)


def build() -> tuple[pd.DataFrame, pd.DataFrame]:
    certs = [
        # Loft done between certificates; roof description changed: clean and confirmed.
        cert("A1", "1", "2025-07-01", 60),
        cert("A2", "1", "2025-09-01", 64, roof="roof 270 mm loft insulation"),
        # Same recommendations: not a before/after pair.
        cert("B1", "2", "2025-07-01", 55),
        cert("B2", "2", "2025-09-01", 56),
        # A new recommendation appeared: not a pair.
        cert("C1", "3", "2025-07-01", 50),
        cert("C2", "3", "2025-09-01", 52),
        # PV done, but the walls description changed too: not clean.
        cert("D1", "4", "2025-07-01", 61),
        cert("D2", "4", "2025-09-01", 75, walls="walls filled cavity", pv_kwp=4.2),
        # Only 5 days apart: excluded.
        cert("E1", "5", "2025-07-01", 61),
        cert("E2", "5", "2025-07-06", 67),
    ]
    steps = (
        steps_for("A1", 60, [LOFT, PV])
        + steps_for("A2", 64, [PV])
        + steps_for("B1", 55, [LOFT])
        + steps_for("B2", 56, [LOFT])
        + steps_for("C1", 50, [LOFT])
        + steps_for("C2", 52, [LOFT, PV])
        + steps_for("D1", 61, [WALLS, PV])
        + steps_for("D2", 75, [WALLS])
        + steps_for("E1", 61, [PV])
        + steps_for("E2", 67, [])
    )
    return pd.DataFrame(certs), pd.DataFrame(steps)


def test_finds_only_genuine_before_after_pairs() -> None:
    pairs = find_pairs(*build())
    assert [(p["sapBefore"], p["sapAfter"]) for p in pairs] == [(60, 64), (61, 75)]
    loft, pv = pairs
    assert loft["installedSequences"] == [1]
    assert (loft["clean"], loft["confirmed"]) == (True, True)
    assert pv["installedSequences"] == [2]
    assert (pv["clean"], pv["confirmed"]) == (False, True)
    assert pv["pvKwpAfter"] == 4.2
    # Address-free: nothing that identifies the home leaves the pipeline.
    for p in pairs:
        assert not {"uprn", "certificate_number", "postcode", "address"} & set(p)


def test_change_flags() -> None:
    before = dict(BASE_FEATURES)
    after = {**BASE_FEATURES, "walls": "insulated"}
    assert change_flags(before, after, ["cavity_wall_insulation"]) == (True, True)
    assert change_flags(before, after, ["loft_insulation"]) == (False, False)
    assert change_flags(before, before, ["loft_insulation"]) == (True, False)
    # Measures with no recorded feature (PV) never fail "confirmed".
    assert change_flags(before, before, ["solar_pv"]) == (True, True)


def test_uplift_slopes_are_clamped_and_need_enough_steps() -> None:
    uplifts = pd.DataFrame(
        [
            {"measure": "condensing_boiler", "n": 5000, "slope_per_sap_point": -0.5436},
            {"measure": "wind_turbine", "n": 5000, "slope_per_sap_point": 0.0044},
            {"measure": "odd", "n": 5000, "slope_per_sap_point": -1.7},
            {"measure": "rare", "n": 20, "slope_per_sap_point": -0.3},
        ]
    )
    assert uplift_slopes(uplifts)["slopes"] == {
        "condensing_boiler": -0.544,
        "odd": -0.9,
        "wind_turbine": 0.0,
    }
