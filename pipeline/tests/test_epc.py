"""Cross-language contract: the pipeline must read certificates exactly like the web app.

The expected values below are the same ones asserted in web/tests/core/epc.test.ts.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from pathtoc.costs import parse_indicative_cost
from pathtoc.epc import CertificateParseError, current_methodology, parse_certificate
from pathtoc.measures import FOSSIL_FUEL_HEATING, measure_codes, measure_for

FIXTURES = Path(__file__).resolve().parents[2] / "web" / "tests" / "fixtures"


def load(name: str) -> object:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def test_terrace_fixture_matches_web_app() -> None:
    cert = parse_certificate(load("terrace-d58.json"))
    assert cert.certificate_number == "0000-1111-2222-3333-4444"
    assert cert.sap_current == 58
    assert cert.tenure == "rented-private"
    assert cert.outward_code == "BS0"
    assert [s.uplift for s in cert.steps] == [3, 7, 2, 1, 2, 6, 6]
    assert [s.measure_id for s in cert.steps][:2] == ["loft_insulation", "solid_wall_insulation"]
    assert cert.steps[0].sap_before == 58
    assert (cert.steps[1].cost_low, cert.steps[1].cost_high) == (4000, 14000)


def test_live_shape_fixture_matches_web_app() -> None:
    cert = parse_certificate(load("live-shape-semi-d61.json"))
    assert [s.uplift for s in cert.steps] == [11, 1, 1, 7]
    assert cert.walls is not None and "Solid brick" in cert.walls
    assert cert.main_heating == "Boiler and radiators, mains gas"
    assert cert.current_methodology is False
    assert (cert.steps[2].cost_low, cert.steps[2].cost_high) == (45, 45)


def test_government_sample_matches_web_app() -> None:
    cert = parse_certificate(load("mhclg-rdsap-21.0.1-sample.json"))
    assert cert.sap_current == 50
    assert cert.tenure == "owner-occupied"
    assert cert.mains_gas is True
    assert [s.uplift for s in cert.steps] == [20, 2, 11]
    assert cert.current_methodology is True


@pytest.mark.parametrize(
    ("sap", "schema", "expected"),
    [
        (10.2, None, True),
        (9.94, "RdSAP-Schema-21.0.1", False),
        (None, "RdSAP-Schema-21.0.0", True),
        (None, "RdSAP-Schema-20.0.0", False),
        (None, "SAP-Schema-19.1.0", True),
        (None, None, False),
    ],
)
def test_methodology_detection(sap: float | None, schema: str | None, expected: bool) -> None:
    assert current_methodology(sap, schema) is expected


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("£100 - £350", (100, 350)),
        ("£4,000 - £14,000", (4000, 14000)),
        ("£450", (450, 450)),
        ("Up to £350", (0, 350)),
        ("£1.2k - £2k", (1200, 2000)),
        (120, (120, 120)),
        ("n/a", None),
        (None, None),
        (-5, None),
    ],
)
def test_cost_parsing_matches_web_app(raw: object, expected: tuple[float, float] | None) -> None:
    assert parse_indicative_cost(raw) == expected


def test_shared_measure_codes() -> None:
    codes = measure_codes()
    assert len(codes) == 64
    assert measure_for(5) == "loft_insulation"
    assert measure_for(52) == "heat_pump"
    assert measure_for(999) == "other"
    assert measure_for(None) == "other"
    assert set(codes.values()) >= FOSSIL_FUEL_HEATING


def test_unknown_ratings_propagate() -> None:
    cert = parse_certificate(
        {
            "energy_rating_current": 50,
            "suggested_improvements": [
                {"sequence": 1, "improvement_details": {"improvement_number": 5}},
                {
                    "sequence": 2,
                    "energy_performance_rating": 60,
                    "improvement_details": {"improvement_number": 6},
                },
            ],
        }
    )
    assert [s.uplift for s in cert.steps] == [None, None]


@pytest.mark.parametrize("payload", [{"data": {"postcode": "BS1 1AA"}}, "nope", None, []])
def test_rejects_unusable_payloads(payload: object) -> None:
    with pytest.raises(CertificateParseError):
        parse_certificate(payload)
