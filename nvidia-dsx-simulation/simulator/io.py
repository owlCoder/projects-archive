from __future__ import annotations

import json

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
                "Peak mreze [kW]": s["peak_grid_kw"],
                "Energija mreze [kWh]": s["grid_energy_kwh"],
                "Obnovljivi udeo [%]": s["renewable_share_pct"],
                "Iskoriscenje OIE [%]": s["renewable_utilization_pct"],
                "Prosecno kasnjenje [h]": s["avg_start_delay_h"],
                "Gubitak performansi [%]": s["avg_performance_loss_pct"],
                "Prekrseni rokovi [%]": s["deadline_violation_pct"],
                "Grid uskladjenost [%]": s["grid_event_compliance_pct"],
                "Zavrseni poslovi [%]": s["completion_pct"],
            }
        )
    return pd.DataFrame(rows)


def result_json(result: SimulationResult) -> bytes:
    payload = {
        "mode": result.mode,
        "summary": result.summary,
        "timeseries": result.timeseries.to_dict(orient="records"),
        "jobs": result.jobs.to_dict(orient="records"),
    }
    return json.dumps(payload, ensure_ascii=False, default=str, indent=2).encode("utf-8")
