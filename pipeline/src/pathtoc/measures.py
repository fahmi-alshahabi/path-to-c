"""RdSAP improvement number → measure family.

The table lives in ``web/src/core/measure-codes.json`` and is shared with the web app,
so both languages classify recommendations identically.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
CODES_PATH = REPO_ROOT / "web" / "src" / "core" / "measure-codes.json"

#: Installing these does not count towards the £10,000 cap.
FOSSIL_FUEL_HEATING = frozenset({"condensing_boiler", "warm_air_unit", "micro_chp"})


@lru_cache(maxsize=1)
def measure_codes() -> dict[int, str]:
    raw = json.loads(CODES_PATH.read_text(encoding="utf-8"))
    return {int(number): str(measure) for number, measure in raw.items()}


def measure_for(improvement_number: int | None) -> str:
    if improvement_number is None:
        return "other"
    return measure_codes().get(improvement_number, "other")
