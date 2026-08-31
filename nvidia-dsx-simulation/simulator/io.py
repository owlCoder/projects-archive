from __future__ import annotations

import pandas as pd

from .engine import SimulationResult


def summary_table(results: dict[str, SimulationResult]) -> pd.DataFrame:
    rows = []
    for name, result in results.items():
        s = result.summary
        rows.append(
            {
                "Režim upravljanja": name,
                "Trošak energije [EUR]": s["cost_eur"],
                "Vršna snaga mreže [kW]": s["peak_grid_kw"],
                "Energija preuzeta iz mreže [kWh]": s["grid_energy_kwh"],
                "Udeo OIE [%]": s["renewable_share_pct"],
                "Iskorišćenje OIE [%]": s["renewable_utilization_pct"],
                "Prosečno kašnjenje [h]": s["avg_start_delay_h"],
                "Gubitak performansi [%]": s["avg_performance_loss_pct"],
                "Prekoračenje rokova [%]": s["deadline_violation_pct"],
                "Usklađenost sa mrežnim limitom [%]": s["grid_event_compliance_pct"],
                "Završeni poslovi [%]": s["completion_pct"],
            }
        )
    return pd.DataFrame(rows)
