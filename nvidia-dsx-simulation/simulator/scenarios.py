from __future__ import annotations

from .config import SimulationConfig


SCENARIOS = {
    "Balansiran": {},
    "Grid dogadjaj": {
        "grid_event_enabled": True,
        "grid_event_reduction_pct": 35.0,
        "grid_event_duration_hours": 3.0,
        "base_grid_limit_kw": 105.0,
    },
    "Visoka cena": {
        "price_profile": "Synthetic market",
        "high_price_threshold_eur_mwh": 95.0,
        "flexible_share": 0.5,
    },
    "Visoki obnovljivi izvori": {
        "renewable_source": "Solar + Wind",
        "renewable_capacity_kw": 60.0,
        "flexible_share": 0.5,
        "peak_shaving_target_ratio": 0.7,
    },
    "Trening intenzivan": {
        "jobs_per_day": 65,
        "avg_gpus_per_job": 18,
        "avg_duration_hours": 3.5,
        "flexible_share": 0.6,
        "high_priority_share": 0.15,
    },
}


def scenario_config(name: str) -> SimulationConfig:
    base = SimulationConfig()
    return base.with_changes(**SCENARIOS.get(name, {}))
