from __future__ import annotations

import pandas as pd

from .engine import SimulationResult


def summary_table(results: dict[str, SimulationResult]) -> pd.DataFrame:
    rows = []
    for name, result in results.items():
        s = result.summary
        rows.append(
            {
                "Scenario": name,
                "Cena [EUR]": s["cost_eur"],
                "Peak mreže [kW]": s["peak_grid_kw"],
                "Energija mreže [kWh]": s["grid_energy_kwh"],
                "Obnovljivi udeo [%]": s["renewable_share_pct"],
                "Iskorišćenje OIE [%]": s["renewable_utilization_pct"],
                "Prosečno kašnjenje [h]": s["avg_start_delay_h"],
                "Gubitak performansi [%]": s["avg_performance_loss_pct"],
                "Prekršeni rokovi [%]": s["deadline_violation_pct"],
                "Grid usklađenost [%]": s["grid_event_compliance_pct"],
                "Završeni poslovi [%]": s["completion_pct"],
            }
        )
    return pd.DataFrame(rows)
