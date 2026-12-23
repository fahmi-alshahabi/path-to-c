import pandas as pd

from pathtoc.study import gas_boiler_rentals


def test_counts_mains_gas_boilers_and_the_share_at_c() -> None:
    rentals = pd.DataFrame(
        {
            "main_heating": [
                "Boiler and radiators, mains gas",
                "Boiler and radiators, mains gas",
                "Boiler and radiators, mains gas, Electric storage heaters",
                "Boiler and radiators, LPG",
                "Community scheme, mains gas",
                "Air source heat pump, radiators, electric",
                None,
            ],
            "sap_current": [69, 68, 74, 80, 75, 85, 70],
        }
    )
    assert gas_boiler_rentals(rentals) == {"count": 3, "share_c_or_above": 2 / 3}


def test_no_gas_boilers_gives_no_share() -> None:
    rentals = pd.DataFrame({"main_heating": ["Electric storage heaters"], "sap_current": [55]})
    assert gas_boiler_rentals(rentals) == {"count": 0, "share_c_or_above": None}
