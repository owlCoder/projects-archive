from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

import numpy as np
import pandas as pd

from .config import SimulationConfig
from .metrics import build_summary
from .models import EnvironmentPoint, Job, StepDecision
from .profiles import ExternalProfiles, generate_external_profiles, generate_jobs
from .schedulers import SchedulerContext, baseline_decision, full_flex_decision, workload_flex_decision


@dataclass(frozen=True)
class SimulationResult:
    mode: str
    timeseries: pd.DataFrame
    jobs: pd.DataFrame
    summary: dict[str, float]


def _performance_factor(cap_ratio: float, alpha: float) -> float:
    return max(0.1, 1.0 - alpha * (1.0 - cap_ratio) ** 2)


def _cluster_power(selected: list[Job], config: SimulationConfig, cap_ratio: float) -> tuple[float, int, float]:
    active_gpus = sum(job.gpu_count for job in selected)
    weighted_utilization = sum(job.gpu_count * job.utilization for job in selected)
    base_power = config.num_gpus * config.gpu_idle_power_kw
    dynamic_power = weighted_utilization * (config.gpu_max_power_kw - config.gpu_idle_power_kw) * cap_ratio
    dc_power = (base_power + dynamic_power) * config.pue
    gpu_utilization_pct = 100 * weighted_utilization / config.num_gpus
    return dc_power, active_gpus, gpu_utilization_pct


def _decision_function(mode: str) -> Callable[[SchedulerContext, SimulationConfig], StepDecision]:
    if mode == "Baseline":
        return baseline_decision
    if mode == "Workload Flex":
        return workload_flex_decision
    if mode == "Full Flex":
        return full_flex_decision
    raise ValueError("Nepoznat rezim simulacije.")


def _jobs_frame(jobs: list[Job], config: SimulationConfig) -> pd.DataFrame:
    rows = []
    for job in jobs:
        completed = job.completed
        start_delay_h = ((job.started_step - job.arrival_step) * config.dt_hours) if job.started_step is not None else np.nan
        nominal_h = job.duration_steps * config.dt_hours
        performance_loss = 100 * (1 - job.performance_sum / job.service_steps) if completed and job.service_steps else np.nan
        deadline_violation = bool(
            (completed and job.completed_step is not None and job.completed_step > job.deadline_step)
            or (not completed and job.deadline_step <= config.steps)
        )
        rows.append(
            {
                "job_id": job.id,
                "arrival_h": job.arrival_step * config.dt_hours,
                "gpus": job.gpu_count,
                "duration_h": nominal_h,
                "priority": job.priority.name,
                "flexible": job.flexible,
                "deadline_h": job.deadline_step * config.dt_hours,
                "started_h": job.started_step * config.dt_hours if job.started_step is not None else np.nan,
                "completed_h": job.completed_step * config.dt_hours if job.completed_step is not None else np.nan,
                "completed": completed,
                "start_delay_h": start_delay_h,
                "performance_loss_pct": performance_loss,
                "deadline_violation": deadline_violation,
            }
        )
    return pd.DataFrame(rows)


def run_simulation(
    config: SimulationConfig,
    mode: str,
    external_profiles: ExternalProfiles | None = None,
) -> SimulationResult:
    config.validate()
    profiles = external_profiles or generate_external_profiles(config)
    if len(profiles.frame) < config.steps:
        raise ValueError("Nema dovoljno podataka za simulaciju.")
    jobs = generate_jobs(config)
    job_by_id = {job.id: job for job in jobs}
    decide = _decision_function(mode)
    frame = profiles.frame.iloc[: config.steps]
    timestamps = frame["timestamp"].to_numpy()
    prices = frame["price_eur_mwh"].to_numpy(dtype=float)
    renewables = frame["renewable_kw"].to_numpy(dtype=float)
    grid_limits = frame["grid_limit_kw"].to_numpy(dtype=float)
    grid_events = frame["grid_event"].to_numpy(dtype=bool)
    forecast_steps = int(config.max_delay_hours / config.dt_hours)
    records: list[dict[str, float | int | bool | pd.Timestamp]] = []
    pending: list[Job] = []
    arrival_index = 0
    for step in range(config.steps):
        while arrival_index < len(jobs) and jobs[arrival_index].arrival_step <= step:
            pending.append(jobs[arrival_index])
            arrival_index += 1
        env = EnvironmentPoint(
            price_eur_mwh=prices[step],
            renewable_kw=renewables[step],
            grid_limit_kw=grid_limits[step],
            grid_event=grid_events[step],
        )
        available = tuple(pending)
        future_end = min(config.steps, step + 1 + forecast_steps)
        context = SchedulerContext(
            step=step,
            environment=env,
            available_jobs=available,
            future_prices=prices[step + 1 : future_end],
            future_renewable_kw=renewables[step + 1 : future_end],
        )
        decision = decide(context, config)
        selected = [job_by_id[job_id] for job_id in decision.selected_job_ids]
        perf = _performance_factor(decision.cap_ratio, config.performance_penalty_alpha)
        selected_ids = set(decision.selected_job_ids)
        for job in available:
            if job.id in selected_ids:
                if job.started_step is None:
                    job.started_step = step
                job.service_steps += 1
                job.performance_sum += perf
                job.remaining_work -= perf
                if job.remaining_work <= 1e-9:
                    job.completed_step = step + 1
            else:
                job.queued_steps += 1
        dc_power, active_gpus, gpu_utilization = _cluster_power(selected, config, decision.cap_ratio)
        renewable_used = min(env.renewable_kw, dc_power)
        grid_power = max(0.0, dc_power - renewable_used)
        waiting_jobs = sum(1 for job in available if job.id not in selected_ids)
        backlog_gpu_hours = sum(job.gpu_count * max(0.0, job.remaining_work) * config.dt_hours for job in available if job.id not in selected_ids)
        records.append(
            {
                "timestamp": timestamps[step],
                "price_eur_mwh": env.price_eur_mwh,
                "renewable_kw": env.renewable_kw,
                "renewable_used_kw": renewable_used,
                "grid_limit_kw": env.grid_limit_kw,
                "grid_event": env.grid_event,
                "dc_power_kw": dc_power,
                "grid_power_kw": grid_power,
                "active_gpus": active_gpus,
                "gpu_utilization_pct": gpu_utilization,
                "cap_ratio": decision.cap_ratio,
                "performance_factor": perf,
                "running_jobs": len(selected),
                "waiting_jobs": waiting_jobs,
                "backlog_gpu_hours": backlog_gpu_hours,
            }
        )
        pending = [job for job in pending if not job.completed]
    timeseries = pd.DataFrame(records)
    jobs_frame = _jobs_frame(jobs, config)
    summary = build_summary(timeseries, jobs_frame, config)
    return SimulationResult(mode=mode, timeseries=timeseries, jobs=jobs_frame, summary=summary)
