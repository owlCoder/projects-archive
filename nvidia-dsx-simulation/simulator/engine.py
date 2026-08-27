from __future__ import annotations

from collections.abc import Sequence
from copy import deepcopy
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
    events: pd.DataFrame
    summary: dict[str, float]


def _performance_factor(cap_ratio: float, alpha: float) -> float:
    return max(0.1, 1.0 - alpha * (1.0 - cap_ratio) ** 2)


def _cluster_power(selected: Sequence[Job], config: SimulationConfig, cap_ratio: float) -> tuple[float, int, float]:
    active_gpus = sum(job.gpu_count for job in selected)
    weighted_utilization = sum(job.gpu_count * job.utilization for job in selected)
    base_power = config.num_gpus * config.gpu_idle_power_kw
    dynamic_power = weighted_utilization * (config.gpu_max_power_kw - config.gpu_idle_power_kw) * cap_ratio
    dc_power = (base_power + dynamic_power) * config.pue
    gpu_utilization_pct = 100 * weighted_utilization / config.num_gpus
    return dc_power, active_gpus, gpu_utilization_pct


def _decision_function(mode: str) -> Callable[[SchedulerContext, SimulationConfig], StepDecision]:
    decisions = {
        "Baseline": baseline_decision,
        "Workload Flex": workload_flex_decision,
        "Full Flex": full_flex_decision,
    }
    try:
        return decisions[mode]
    except KeyError as exc:
        raise ValueError("Nepoznat režim simulacije.") from exc


def _jobs_frame(jobs: Sequence[Job], config: SimulationConfig) -> pd.DataFrame:
    rows: list[dict[str, object]] = []
    for job in jobs:
        completed = job.completed
        start_delay_h = (
            (job.started_step - job.arrival_step) * config.dt_hours
            if job.started_step is not None
            else np.nan
        )
        nominal_h = job.duration_steps * config.dt_hours
        performance_loss = (
            100 * (1 - job.performance_sum / job.service_steps)
            if completed and job.service_steps
            else np.nan
        )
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
    jobs: Sequence[Job] | None = None,
) -> SimulationResult:
    """Run one control mode over a deterministic workload and environment.

    When ``jobs`` is supplied, the sequence is deep-copied before execution so
    multiple control modes can be compared against exactly the same workload
    realization without sharing mutable runtime state.
    """
    config.validate()
    profiles = external_profiles or generate_external_profiles(config)
    if len(profiles.frame) < config.steps:
        raise ValueError("Nema dovoljno podataka za simulaciju.")

    runtime_jobs = deepcopy(list(jobs)) if jobs is not None else generate_jobs(config)
    job_by_id = {job.id: job for job in runtime_jobs}
    decide = _decision_function(mode)

    frame = profiles.frame.iloc[: config.steps]
    timestamps = frame["timestamp"].to_numpy()
    prices = frame["price_eur_mwh"].to_numpy(dtype=float)
    renewables = frame["renewable_kw"].to_numpy(dtype=float)
    grid_limits = frame["grid_limit_kw"].to_numpy(dtype=float)
    grid_events = frame["grid_event"].to_numpy(dtype=bool)
    forecast_steps = int(config.max_delay_hours / config.dt_hours)

    records: list[dict[str, float | int | bool | pd.Timestamp]] = []
    events: list[dict[str, object]] = []
    pending: list[Job] = []
    arrival_index = 0
    previous_grid_event = False
    previous_grid_violation = False
    previous_high_price = False
    previous_renewable_surplus = False
    previous_deferred_flexible = False
    previous_cap_ratio: float | None = None

    def add_event(step: int, category: str, message: str, value: float | None = None) -> None:
        events.append(
            {
                "step": step,
                "timestamp": timestamps[step],
                "category": category,
                "message": message,
                "value": value,
            }
        )

    for step in range(config.steps):
        while arrival_index < len(runtime_jobs) and runtime_jobs[arrival_index].arrival_step <= step:
            pending.append(runtime_jobs[arrival_index])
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
        selected_ids = set(decision.selected_job_ids)
        performance = _performance_factor(decision.cap_ratio, config.performance_penalty_alpha)

        for job in available:
            if job.id in selected_ids:
                if job.started_step is None:
                    job.started_step = step
                job.service_steps += 1
                job.performance_sum += performance
                job.remaining_work -= performance
                if job.remaining_work <= 1e-9:
                    job.completed_step = step + 1
            else:
                job.queued_steps += 1

        dc_power, active_gpus, gpu_utilization = _cluster_power(selected, config, decision.cap_ratio)
        renewable_used = min(env.renewable_kw, dc_power)
        grid_power = max(0.0, dc_power - renewable_used)
        waiting_jobs = len(available) - len(selected)
        deferred_flexible_jobs = sum(
            1 for job in available if job.id not in selected_ids and job.flexible
        )
        backlog_gpu_hours = sum(
            job.gpu_count * max(0.0, job.remaining_work) * config.dt_hours
            for job in available
            if job.id not in selected_ids
        )
        grid_violation = grid_power > env.grid_limit_kw + 1e-6
        high_price = env.price_eur_mwh > config.high_price_threshold_eur_mwh
        renewable_surplus = env.renewable_kw > dc_power + 1e-6
        controller_reaction = decision.cap_ratio < 1.0 - 1e-6 or deferred_flexible_jobs > 0

        if env.grid_event and not previous_grid_event:
            add_event(step, "GRID_EVENT_START", "Mrežni događaj je aktiviran.", env.grid_limit_kw)
        if previous_grid_event and not env.grid_event:
            add_event(step, "GRID_EVENT_END", "Mrežni događaj je završen.", env.grid_limit_kw)
        if high_price and not previous_high_price:
            add_event(step, "HIGH_PRICE", "Cena energije je iznad praga visoke cene.", env.price_eur_mwh)
        if renewable_surplus and not previous_renewable_surplus:
            add_event(
                step,
                "RENEWABLE_SURPLUS",
                "Raspoloživa OIE snaga prelazi snagu data centra.",
                env.renewable_kw,
            )
        if decision.cap_ratio < 1.0 - 1e-6 and (
            previous_cap_ratio is None or abs(decision.cap_ratio - previous_cap_ratio) >= 0.01
        ):
            add_event(
                step,
                "POWER_CAP_CHANGE",
                f"Ograničenje GPU snage je {decision.cap_ratio * 100:.1f}%.",
                decision.cap_ratio,
            )
        if (
            previous_cap_ratio is not None
            and previous_cap_ratio < 1.0 - 1e-6
            and decision.cap_ratio >= 1.0 - 1e-6
        ):
            add_event(
                step,
                "POWER_CAP_CHANGE",
                "Ograničenje GPU snage je vraćeno na 100%.",
                decision.cap_ratio,
            )
        if deferred_flexible_jobs > 0 and not previous_deferred_flexible:
            add_event(
                step,
                "JOB_DELAY",
                f"Odloženo fleksibilnih poslova: {deferred_flexible_jobs}.",
                float(deferred_flexible_jobs),
            )
        if previous_deferred_flexible and deferred_flexible_jobs == 0:
            add_event(step, "JOB_DELAY", "Nema više odloženih fleksibilnih poslova.", 0.0)
        if grid_violation and not previous_grid_violation:
            add_event(
                step,
                "GRID_LIMIT_EXCEEDED",
                "Snaga iz mreže prelazi trenutni mrežni limit.",
                grid_power,
            )
        if previous_grid_violation and not grid_violation:
            add_event(
                step,
                "GRID_COMPLIANCE_RESTORED",
                "Snaga iz mreže je vraćena ispod trenutnog limita.",
                grid_power,
            )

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
                "performance_factor": performance,
                "running_jobs": len(selected),
                "waiting_jobs": waiting_jobs,
                "deferred_flexible_jobs": deferred_flexible_jobs,
                "backlog_gpu_hours": backlog_gpu_hours,
                "controller_reaction": controller_reaction,
            }
        )

        previous_grid_event = env.grid_event
        previous_grid_violation = grid_violation
        previous_high_price = high_price
        previous_renewable_surplus = renewable_surplus
        previous_deferred_flexible = deferred_flexible_jobs > 0
        previous_cap_ratio = decision.cap_ratio
        pending = [job for job in pending if not job.completed]

    if previous_grid_event:
        add_event(
            config.steps - 1,
            "GRID_EVENT_END",
            "Mrežni događaj se završava na kraju simulacionog horizonta.",
            grid_limits[-1],
        )

    timeseries = pd.DataFrame(records)
    jobs_frame = _jobs_frame(runtime_jobs, config)
    events_frame = pd.DataFrame(
        events,
        columns=["step", "timestamp", "category", "message", "value"],
    )
    summary = build_summary(timeseries, jobs_frame, config)
    return SimulationResult(
        mode=mode,
        timeseries=timeseries,
        jobs=jobs_frame,
        events=events_frame,
        summary=summary,
    )
