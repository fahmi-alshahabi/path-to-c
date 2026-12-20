"""Decomposes strict repeat pairs into exact repeats vs genuine reassessments (for the report)."""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np

from pathtoc.study import load, recommendation_signatures, repeat_pairs


def main(data_dir: Path, years: list[int]) -> dict[str, float]:
    certs, steps = load(data_dir, years)
    pairs = repeat_pairs(certs, recs=recommendation_signatures(steps))
    diff = (pairs["sap2"] - pairs["sap1"]).to_numpy(dtype=float)
    zero = diff == 0
    nonzero = diff[~zero]
    # If genuine reassessments have per-certificate SD sigma, P(diff rounds to 0) is about
    # P(|N(0, 2 sigma^2)| < 0.5). Solve the mixture for the share of exact repeats.
    sigma_all = float(np.std(diff, ddof=1)) / math.sqrt(2)
    p0 = math.erf(0.5 / (2 * sigma_all)) if sigma_all > 0 else 1.0
    share_zero = float(zero.mean())
    share_exact_repeats = max(0.0, (share_zero - p0) / (1 - p0)) if p0 < 1 else 1.0
    result = {
        "n_pairs": len(diff),
        "share_identical_rating": share_zero,
        "estimated_share_exact_relodgements": share_exact_repeats,
        "sd_diff_all": float(np.std(diff, ddof=1)),
        "sigma_all_pairs": sigma_all,
        "sd_diff_nonzero": float(np.std(nonzero, ddof=1)) if len(nonzero) > 1 else float("nan"),
        "mean_diff_nonzero": float(np.mean(nonzero)) if len(nonzero) else float("nan"),
        "p90_abs_diff": float(np.percentile(np.abs(diff), 90)),
        "share_abs_diff_ge_3": float((np.abs(diff) >= 3).mean()),
    }
    out = data_dir / "study" / "pairs-detail.json"
    out.write_text(json.dumps(result, indent=2))
    return result


if __name__ == "__main__":
    print(json.dumps(main(Path(__file__).resolve().parents[3] / "data", [2025, 2026]), indent=2))
