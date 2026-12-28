from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from .config import SimulationConfig
from .models import EnvironmentPoint, Job, StepDecision


@dataclass(frozen=True)
class SchedulerContext:
    step: int
    environment: EnvironmentPoint
    available_jobs: tuple[Job, ...]
    future_prices: Sequence[float] = ()
    future_renewable_kw: Sequence[float] = ()


def _power_components(jobs: list[Job], config: SimulationConfig) -> tuple[float, float]:
    base = config.num_gpus * config.gpu_idle_power_kw * config.pue
    dynamic = sum(
        job.gpu_count * job.utilization * (config.gpu_max_power_kw - config.gpu_idle_power_kw)
        for job in jobs
    ) * config.pue
    return base, dynamic


def _power_for_jobs(jobs: list[Job], config: SimulationConfig, cap_ratio: float) -> float:
    base, dynamic = _power_components(jobs, config)
    return base + cap_ratio * dynamic


def _required_cap_ratio(jobs: list[Job], config: SimulationConfig, target_dc_kw: float) -> float:
    base, dynamic = _power_components(jobs, config)
    if dynamic <= 1e-9:
        return 1.0
    return (target_dc_kw - base) / dynamic


def _deadline_urgency(job: Job, step: int) -> float:
    slack = max(0.25, job.deadline_step - step - job.remaining_work)
    return 1.0 / slack


def _score(job: Job, context: SchedulerContext, config: SimulationConfig) -> float:
    env = context.environment
    priority = int(job.priority) / 3
    urgency = min(1.0, _deadline_urgency(job, context.step) * 4)
    renewable_ratio = min(1.0, env.renewable_kw / max(config.base_grid_limit_kw, 1e-9)) if config.renewable_aware else 0.0
    price_ratio = max(0.0, env.price_eur_mwh - config.high_price_threshold_eur_mwh) / max(config.high_price_threshold_eur_mwh, 1e-9)
    flex_factor = 1.0 if job.flexible else 0.0
    running_bonus = 35.0 if job.started_step is not None else 0.0
    return (
        config.priority_weight * priority
        + config.deadline_weight * urgency
        + config.renewable_weight * renewable_ratio * flex_factor
        - config.price_weight * price_ratio * flex_factor
        + running_bonus
    )


def _must_run(job: Job, step: int) -> bool:
    return not job.flexible or step + job.remaining_work >= job.deadline_step - 0.5


def _can_defer(job: Job, context: SchedulerContext, config: SimulationConfig) -> bool:
    if not job.flexible or not config.enable_workload_shifting:
        return False
    if _must_run(job, context.step):
        return False
    env = context.environment
    expensive = env.price_eur_mwh > config.high_price_threshold_eur_mwh
    grid_tight = config.grid_response and env.grid_limit_kw < config.base_grid_limit_kw * 0.95
    slack_steps = max(0, int(job.deadline_step - context.step - job.remaining_work))
    horizon = min(slack_steps, len(context.future_prices), len(context.future_renewable_kw))
    renewable_opportunity = False
    price_opportunity = False
    if horizon > 0:
        best_renewable = max(context.future_renewable_kw[:horizon])
        min_price = min(context.future_prices[:horizon])
        renewable_gain = best_renewable - env.renewable_kw
        renewable_opportunity = config.renewable_aware and renewable_gain > 0.18 * max(config.renewable_capacity_kw, 1.0)
        price_opportunity = min_price < 0.82 * env.price_eur_mwh
    return expensive or grid_tight or renewable_opportunity or price_opportunity


def _select_jobs(context: SchedulerContext, config: SimulationConfig, flex: bool) -> list[Job]:
    jobs = list(context.available_jobs)
    if flex and config.enable_workload_shifting:
        jobs.sort(key=lambda job: (-_score(job, context, config), job.arrival_step, job.id))
    else:
        jobs.sort(key=lambda job: (job.started_step is None, -int(job.priority), job.arrival_step, job.id))
    selected: list[Job] = []
    used_gpus = 0
    for job in jobs:
        if flex and _can_defer(job, context, config):
            continue
        if used_gpus + job.gpu_count <= config.num_gpus:
            selected.append(job)
            used_gpus += job.gpu_count
    return selected


def _target_grid_power(context: SchedulerContext, config: SimulationConfig) -> float:
    if not config.grid_response:
        return float("inf")
    soft_target = config.base_grid_limit_kw * config.peak_shaving_target_ratio
    return min(context.environment.grid_limit_kw, soft_target)


def _drop_flexible_until_target(
    selected: list[Job],
    context: SchedulerContext,
    config: SimulationConfig,
    cap_ratio: float,
) -> list[Job]:
    if not config.grid_response or not config.enable_workload_shifting:
        return selected
    target_dc = _target_grid_power(context, config) + context.environment.renewable_kw
    current_power = _power_for_jobs(selected, config, cap_ratio)
    if current_power <= target_dc:
        return selected
    cap_dynamic_kw = cap_ratio * (config.gpu_max_power_kw - config.gpu_idle_power_kw) * config.pue
    removable = sorted(
        [job for job in selected if job.flexible and not _must_run(job, context.step)],
        key=lambda job: (_score(job, context, config), -job.gpu_count),
    )
    kept = list(selected)
    for job in removable:
        kept.remove(job)
        current_power -= job.gpu_count * job.utilization * cap_dynamic_kw
        if current_power <= target_dc:
            break
    return kept


def baseline_decision(context: SchedulerContext, config: SimulationConfig) -> StepDecision:
    selected = _select_jobs(context, config, flex=False)
    return StepDecision(tuple(job.id for job in selected), 1.0)


def workload_flex_decision(context: SchedulerContext, config: SimulationConfig) -> StepDecision:
    selected = _select_jobs(context, config, flex=True)
    selected = _drop_flexible_until_target(selected, context, config, 1.0)
    return StepDecision(tuple(job.id for job in selected), 1.0)


def full_flex_decision(context: SchedulerContext, config: SimulationConfig) -> StepDecision:
    selected = _select_jobs(context, config, flex=True)
    target_dc = _target_grid_power(context, config) + context.environment.renewable_kw
    cap_ratio = 1.0
    if config.enable_power_capping and config.grid_response and selected:
        required = _required_cap_ratio(selected, config, target_dc)
        if required < 1.0:
            cap_ratio = max(config.min_power_cap_ratio, required)
    selected = _drop_flexible_until_target(selected, context, config, cap_ratio)
    if config.enable_power_capping and config.grid_response and selected:
        required = _required_cap_ratio(selected, config, target_dc)
        cap_ratio = min(1.0, max(config.min_power_cap_ratio, required)) if required < 1.0 else 1.0
    return StepDecision(tuple(job.id for job in selected), cap_ratio)
