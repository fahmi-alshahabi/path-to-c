"""Parsing of EPC indicative cost strings, mirroring ``web/src/core/money.ts``."""

from __future__ import annotations

import re

_NUMBER = re.compile(r"£?\s*([\d,]+(?:\.\d+)?)\s*(k)?", re.IGNORECASE)


def parse_indicative_cost(raw: object) -> tuple[float, float] | None:
    """'£220 - £250' → (220, 250); '£450' → (450, 450); 'Up to £350' → (0, 350)."""
    if isinstance(raw, bool):
        return None
    if isinstance(raw, (int, float)):
        return (float(raw), float(raw)) if raw >= 0 else None
    if not isinstance(raw, str):
        return None
    values: list[float] = []
    for digits, thousands in _NUMBER.findall(raw):
        if not digits:
            continue
        value = float(digits.replace(",", ""))
        if thousands:
            value *= 1000
        values.append(value)
    if not values:
        return None
    if re.search(r"up to", raw, re.IGNORECASE) and len(values) == 1:
        return (0.0, values[0])
    return (min(values), max(values))
