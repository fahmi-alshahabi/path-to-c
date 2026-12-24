"""Analyses that calibrate the planner and feed the data insights.

1. Reassessment variability: repeat certificates of the same, unchanged home (same UPRN,
   identical recorded features) tell us how much two assessments disagree. Under a simple
   measurement model (each rating = truth + independent noise), SD(difference) = sigma * sqrt(2).
2. Methodology shift: the same unchanged home rated under SAP 9.94 and then RdSAP 10.
3. Measure uplifts: how many SAP points each recommended measure adds, and how that depends
   on the starting rating (diminishing returns).

Everything published from here is aggregated; UPRNs and postcodes never leave ``data/``.
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from pathtoc import areas, gas_boilers, guides
from pathtoc.gas_boilers import has_gas_boiler
from pathtoc.guides import dwelling_group, era

FEATURES = [
    "dwelling_type", "walls", "roof", "floor", "windows", "main_heating",
    "heating_controls", "hot_water", "lighting", "secondary_heating",
]  # fmt: skip
MIN_DAYS_APART = 14
MIN_PAIRS_TO_CALIBRATE = 30


def load(data_dir: Path, years: list[int]) -> tuple[pd.DataFrame, pd.DataFrame]:
    certs = pd.concat(
        [pd.read_parquet(data_dir / "processed" / str(y) / "certificates.parquet") for y in years],
        ignore_index=True,
    ).drop_duplicates("certificate_number")
    steps = pd.concat(
        [pd.read_parquet(data_dir / "processed" / str(y) / "steps.parquet") for y in years],
        ignore_index=True,
    ).drop_duplicates(["certificate_number", "sequence"])
    certs["lodged_on"] = pd.to_datetime(certs["lodged_on"], errors="coerce")
    return certs, steps


def robust_sd(values: np.ndarray) -> float:
    """1.4826 x MAD: an SD estimate that ignores a few wild outliers (e.g. data-entry errors)."""
    if len(values) == 0:
        return float("nan")
    return float(1.4826 * np.median(np.abs(values - np.median(values))))


def bootstrap_ci(
    values: np.ndarray, stat: Any, n: int = 2000, seed: int = 7
) -> tuple[float, float]:
    rng = np.random.default_rng(seed)
    boots = [stat(rng.choice(values, size=len(values), replace=True)) for _ in range(n)]
    lo, hi = np.percentile(boots, [2.5, 97.5])
    return float(lo), float(hi)


@dataclass
class PairStudy:
    n_pairs: int
    mean_diff: float
    sd_diff: float
    robust_sd_diff: float
    sigma: float  # per-assessment SD = robust_sd_diff / sqrt(2)
    sigma_ci: tuple[float, float]
    share_band_changed: float


def recommendation_signatures(steps: pd.DataFrame) -> pd.Series:
    """Per certificate, the sorted list of recommended improvement numbers.

    Feature descriptions miss some changes: a new condensing boiler is still "Boiler and
    radiators, mains gas", and solar PV isn't described at all. If either was installed
    between two assessments, its recommendation disappears from the second certificate,
    so identical recommendation lists are a much stronger test of "unchanged home".
    """
    numbers = steps.dropna(subset=["improvement_number"]).astype({"improvement_number": int})
    return numbers.groupby("certificate_number")["improvement_number"].agg(
        lambda s: ",".join(str(n) for n in sorted(s))
    )


def repeat_pairs(
    certs: pd.DataFrame, *, old_then_new: bool = False, recs: pd.Series | None = None
) -> pd.DataFrame:
    """Consecutive certificates of the same UPRN with identical features (and, when given,
    identical recommendations), >= 14 days apart."""
    df = certs.dropna(subset=["uprn", "lodged_on"]).sort_values(["uprn", "lodged_on"])
    signature = df[FEATURES[0]].astype(str)
    for column in FEATURES[1:]:
        signature = signature + "|" + df[column].astype(str)
    if recs is not None:
        signature = signature + "|recs:" + df["certificate_number"].map(recs).fillna("").astype(str)
    df = df.assign(signature=signature)
    nxt = df.groupby("uprn").shift(-1)
    pairs = pd.DataFrame(
        {
            "sap1": df["sap_current"],
            "sap2": nxt["sap_current"],
            "days": (nxt["lodged_on"] - df["lodged_on"]).dt.days,
            "same_features": df["signature"] == nxt["signature"],
            "area_ratio": nxt["floor_area_m2"] / df["floor_area_m2"],
            "new1": df["current_methodology"],
            "new2": nxt["current_methodology"],
        }
    ).dropna(subset=["sap2"])
    pairs = pairs[
        pairs["same_features"]
        & (pairs["days"] >= MIN_DAYS_APART)
        & pairs["area_ratio"].between(0.95, 1.05)
    ]
    if old_then_new:
        return pairs[(~pairs["new1"].astype(bool)) & pairs["new2"].astype(bool)]
    return pairs[pairs["new1"].astype(bool) & pairs["new2"].astype(bool)]


def summarise_pairs(pairs: pd.DataFrame) -> PairStudy | None:
    if len(pairs) == 0:
        return None
    diff = (pairs["sap2"] - pairs["sap1"]).to_numpy(dtype=float)
    rsd = robust_sd(diff)
    lo, hi = bootstrap_ci(diff, robust_sd)

    def band(s: float) -> int:
        return sum(s >= t for t in (21, 39, 55, 69, 81, 92))

    changed = np.mean(
        [band(a) != band(b) for a, b in zip(pairs["sap1"], pairs["sap2"], strict=True)]
    )
    return PairStudy(
        n_pairs=len(pairs),
        mean_diff=float(np.mean(diff)),
        sd_diff=float(np.std(diff, ddof=1)) if len(diff) > 1 else float("nan"),
        robust_sd_diff=rsd,
        sigma=rsd / math.sqrt(2),
        sigma_ci=(lo / math.sqrt(2), hi / math.sqrt(2)),
        share_band_changed=float(changed),
    )


def measure_uplifts(steps: pd.DataFrame, certs: pd.DataFrame) -> pd.DataFrame:
    """Per measure: n, median and IQR of uplift, and the slope of uplift on starting rating."""
    current = certs.loc[certs["current_methodology"].astype(bool), ["certificate_number"]]
    s = steps.merge(current, on="certificate_number")
    s = s.dropna(subset=["uplift", "sap_before"])
    s = s[(s["uplift"] > -20) & (s["uplift"] < 60) & (s["measure_id"] != "other")]
    rows = []
    for measure, g in s.groupby("measure_id"):
        x = g["sap_before"].to_numpy(dtype=float)
        y = g["uplift"].to_numpy(dtype=float)
        slope = float(np.polyfit(x, y, 1)[0]) if len(g) >= 50 and np.ptp(x) > 0 else float("nan")
        cost_mid = ((g["cost_low"] + g["cost_high"]) / 2).median()
        rows.append(
            {
                "measure": measure,
                "n": len(g),
                "median_uplift": float(np.median(y)),
                "p25": float(np.percentile(y, 25)),
                "p75": float(np.percentile(y, 75)),
                "slope_per_sap_point": slope,
                "median_cost_mid": float(cost_mid) if pd.notna(cost_mid) else float("nan"),
            }
        )
    return pd.DataFrame(rows).sort_values("n", ascending=False).reset_index(drop=True)


SLOPE_MIN_STEPS = 300
SLOPE_FLOOR = -0.9


def uplift_slopes(uplifts: pd.DataFrame) -> dict[str, Any]:
    """Diminishing-returns slopes for the web planner, by measure.

    Only measures with enough steps to estimate a slope are included. Slopes are clamped to
    [-0.9, 0]: a positive slope isn't plausible physics here, and the planner relies on
    |slope| < 1 so an out-of-order step can never overshoot the certificate's own path.
    """
    slopes: dict[str, float] = {}
    for row in uplifts.to_dict("records"):
        slope = row["slope_per_sap_point"]
        if row["n"] >= SLOPE_MIN_STEPS and pd.notna(slope):
            slopes[str(row["measure"])] = round(min(0.0, max(SLOPE_FLOOR, float(slope))), 3)
    return {
        "source": (
            "Slope of each step's SAP uplift on its starting rating, from RdSAP 10 certificates "
            "in the EPB register (docs/DATA_REPORT.md section 3). Written by `pathtoc study`."
        ),
        "slopes": dict(sorted(slopes.items())),
    }


def rental_snapshots(
    certs: pd.DataFrame, steps: pd.DataFrame, limit: int, seed: int = 11
) -> list[dict[str, Any]]:
    """Address-free planner inputs for private rentals below C on today's methodology."""
    pool = certs[
        (certs["tenure"] == "rented-private")
        & certs["current_methodology"].astype(bool)
        & (certs["sap_current"] < 69)
        & (certs["n_steps"] > 0)
    ]
    pool = pool.sample(n=min(limit, len(pool)), random_state=seed)
    return planner_inputs(pool, steps)


def planner_inputs(pool: pd.DataFrame, steps: pd.DataFrame) -> list[dict[str, Any]]:
    """What the planner needs to know about each home in ``pool``: no address or identifier."""
    in_pool = steps[steps["certificate_number"].isin(pool["certificate_number"])]
    recommendations: dict[str, list[dict[str, Any]]] = {}
    for r in in_pool.sort_values(["certificate_number", "sequence"]).to_dict("records"):
        recommendations.setdefault(r["certificate_number"], []).append(_recommendation(r))
    gas_boiler = has_gas_boiler(pool["main_heating"])
    return [
        {
            "sapCurrent": float(row["sap_current"]),
            "lodgedOn": pd.Timestamp(row["lodged_on"]).strftime("%Y-%m-%d"),
            "dwellingType": row["dwelling_type"],
            "group": dwelling_group(row["dwelling_type"]),
            "era": era(row.get("construction_age_band")),
            "gasBoiler": bool(gas),
            "recommendations": recommendations.get(row["certificate_number"], []),
        }
        for row, gas in zip(pool.to_dict("records"), gas_boiler, strict=True)
    ]


def area_planner_inputs(
    homes: pd.DataFrame, steps: pd.DataFrame, codes: list[str]
) -> dict[str, list[dict[str, Any]]]:
    """Planner inputs for every below-C rental in the areas with published figures.

    The few homes with no recommendations are included, because they count as unlikely to
    reach C within the cap.
    """
    pool = homes[homes["below"] & homes["area"].isin(codes)]
    inputs: dict[str, list[dict[str, Any]]] = {code: [] for code in codes}
    for code, home in zip(pool["area"], planner_inputs(pool, steps), strict=True):
        inputs[code].append(home)
    return inputs


def _opt(value: Any) -> float | None:
    return None if value is None or pd.isna(value) else float(value)


def _recommendation(r: dict[Any, Any]) -> dict[str, Any]:
    number = _opt(r["improvement_number"])
    low, high = _opt(r["cost_low"]), _opt(r["cost_high"])
    return {
        "sequence": int(r["sequence"]),
        "improvementNumber": None if number is None else int(number),
        "measureId": r["measure_id"],
        "sapAfter": _opt(r["sap_after"]),
        "upliftInSequence": _opt(r["uplift"]),
        "indicativeCost": None if low is None or high is None else {"low": low, "high": high},
    }


def gas_boiler_rentals(rentals: pd.DataFrame) -> dict[str, int | float | None]:
    """Rentals with a mains gas boiler: how many, and the share already at C (69 or more).

    Answers a common landlord question: can a home with a gas boiler reach C on today's rating?
    """
    gas = rentals[has_gas_boiler(rentals["main_heating"])]
    share = float((gas["sap_current"] >= 69).mean()) if len(gas) else None
    return {"count": len(gas), "share_c_or_above": share}


def run(
    data_dir: Path,
    years: list[int],
    out_dir: Path,
    snapshot_limit: int = 20000,
    slopes_path: Path | None = None,
) -> dict[str, Any]:
    certs, steps = load(data_dir, years)
    current = certs["current_methodology"].astype(bool)
    rentals = certs[certs["tenure"] == "rented-private"]
    rentals_current = rentals[rentals["current_methodology"].astype(bool)]

    recs = recommendation_signatures(steps)
    loose = summarise_pairs(repeat_pairs(certs))
    same = summarise_pairs(repeat_pairs(certs, recs=recs))
    shift = summarise_pairs(repeat_pairs(certs, old_then_new=True, recs=recs))
    uplifts = measure_uplifts(steps, certs)

    summary: dict[str, Any] = {
        "generated_on": date.today().isoformat(),
        "years": years,
        "certificates": len(certs),
        "current_methodology_share": float(current.mean()),
        "private_rentals": len(rentals),
        "private_rentals_current_methodology": len(rentals_current),
        "private_rentals_below_c_share": float((rentals_current["sap_current"] < 69).mean())
        if len(rentals_current)
        else None,
        "gas_boiler_rentals": gas_boiler_rentals(rentals_current),
        "reassessment": None if same is None else same.__dict__,
        "reassessment_features_only": None if loose is None else loose.__dict__,
        "methodology_shift": None if shift is None else shift.__dict__,
        "calibrated": same is not None and same.n_pairs >= MIN_PAIRS_TO_CALIBRATE,
    }
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "study-summary.json").write_text(
        json.dumps(summary, indent=2, default=float), newline="\n"
    )
    uplifts.to_csv(out_dir / "measure-uplifts.csv", index=False)
    if slopes_path is not None:
        slopes_path.write_text(json.dumps(uplift_slopes(uplifts), indent=2) + "\n", newline="\n")
    summary["guide_groups"] = guides.run(certs, steps, out_dir / "guides-profile.json")
    gas_boilers.run(certs, steps, out_dir / "gas-boilers.json")
    snapshots = rental_snapshots(certs, steps, snapshot_limit)
    (out_dir / "rental-snapshots.json").write_text(json.dumps(snapshots))
    local = areas.local_rentals(certs)
    codes = areas.run(local, out_dir / "areas.json")
    by_area = area_planner_inputs(local, steps, codes)
    (out_dir / "area-snapshots.json").write_text(json.dumps(by_area))
    summary["snapshots_exported"] = len(snapshots)
    return summary
