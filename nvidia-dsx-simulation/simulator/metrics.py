from __future__ import annotations

import numpy as np
import pandas as pd

from .config import SimulationConfig


def build_summary(timeseries: pd.DataFrame, jobs: pd.DataFrame, config: SimulationConfig) -> dict[str, float]:
    dt = config.dt_hours
    dc_energy = float((timeseries["dc_power_kw"] * dt).sum())
    grid_energy = float((timeseries["grid_power_kw"] * dt).sum())
    renewable_used = float((timeseries["renewable_used_kw"] * dt).sum())
    renewable_available = float((timeseries["renewable_kw"] * dt).sum())
    cost = float(((timeseries["grid_power_kw"] * dt / 1000) * timeseries["price_eur_mwh"]).sum())
    event_rows = timeseries[timeseries["grid_event"]]
    if len(event_rows):
        compliance = float((event_rows["grid_power_kw"] <= event_rows["grid_limit_kw"] + 1e-6).mean() * 100)
    else:
        compliance = 100.0
    completed = jobs[jobs["completed"]]
    if len(completed):
        avg_start_delay = float(completed["start_delay_h"].mean())
        avg_performance_loss = float(completed["performance_loss_pct"].mean())
        deadline_violation = float(jobs["deadline_violation"].mean() * 100) if len(jobs) else 0.0
    else:
        avg_start_delay = 0.0
        avg_performance_loss = 0.0
        deadline_violation = float(jobs["deadline_violation"].mean() * 100) if len(jobs) else 0.0
    return {
        "dc_energy_kwh": dc_energy,
        "grid_energy_kwh": grid_energy,
        "cost_eur": cost,
        "peak_dc_kw": float(timeseries["dc_power_kw"].max()),
        "peak_grid_kw": float(timeseries["grid_power_kw"].max()),
        "renewable_used_kwh": renewable_used,
        "renewable_available_kwh": renewable_available,
        "renewable_share_pct": 100 * renewable_used / dc_energy if dc_energy > 0 else 0.0,
        "renewable_utilization_pct": 100 * renewable_used / renewable_available if renewable_available > 0 else 0.0,
        "avg_start_delay_h": avg_start_delay,
        "avg_performance_loss_pct": avg_performance_loss,
        "deadline_violation_pct": deadline_violation,
        "completed_jobs": float(len(completed)),
        "total_jobs": float(len(jobs)),
        "completion_pct": 100 * len(completed) / len(jobs) if len(jobs) else 0.0,
        "grid_event_compliance_pct": compliance,
        "avg_gpu_utilization_pct": float(timeseries["gpu_utilization_pct"].mean()),
        "avg_power_cap_pct": float(timeseries.loc[timeseries["active_gpus"] > 0, "cap_ratio"].mean() * 100) if (timeseries["active_gpus"] > 0).any() else 100.0,
    }


def compare_summaries(reference: dict[str, float], candidate: dict[str, float]) -> dict[str, float]:
    def improvement(ref_key: str, candidate_key: str | None = None) -> float:
        key = candidate_key or ref_key
        ref = reference[ref_key]
        value = candidate[key]
        return 100 * (ref - value) / ref if ref else 0.0

    return {
        "cost_saving_pct": improvement("cost_eur"),
        "peak_grid_reduction_pct": improvement("peak_grid_kw"),
        "grid_energy_reduction_pct": improvement("grid_energy_kwh"),
        "renewable_share_gain_pp": candidate["renewable_share_pct"] - reference["renewable_share_pct"],
        "delay_change_h": candidate["avg_start_delay_h"] - reference["avg_start_delay_h"],
        "deadline_change_pp": candidate["deadline_violation_pct"] - reference["deadline_violation_pct"],
    }
