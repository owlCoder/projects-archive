from __future__ import annotations

import io
from dataclasses import dataclass

import numpy as np
import pandas as pd

from .config import SimulationConfig
from .models import Job, Priority


@dataclass(frozen=True)
class ExternalProfiles:
    frame: pd.DataFrame


def _timestamps(config: SimulationConfig) -> pd.DatetimeIndex:
    return pd.date_range("2026-01-05", periods=config.steps, freq=f"{config.step_minutes}min")


def generate_price_profile(config: SimulationConfig, rng: np.random.Generator) -> np.ndarray:
    timestamps = _timestamps(config)
    hours = timestamps.hour.to_numpy() + timestamps.minute.to_numpy() / 60
    if config.price_profile == "Constant":
        return np.full(config.steps, config.constant_price_eur_mwh, dtype=float)
    if config.price_profile == "Synthetic market":
        base = 68 + 16 * np.sin((hours - 7) * np.pi / 12) + 36 * np.exp(-((hours - 18.5) ** 2) / 5)
        noise = rng.normal(0, 5.5, config.steps)
        return np.clip(base + noise, 25, 230)
    price = np.select(
        [hours < 6, hours < 16, hours < 21],
        [48.0, 78.0, 138.0],
        default=68.0,
    )
    weekday_factor = np.where(timestamps.dayofweek.to_numpy() < 5, 1.0, 0.88)
    return price * weekday_factor


def generate_renewable_profile(config: SimulationConfig, rng: np.random.Generator) -> np.ndarray:
    timestamps = _timestamps(config)
    hours = timestamps.hour.to_numpy() + timestamps.minute.to_numpy() / 60
    if config.renewable_source == "None" or config.renewable_capacity_kw == 0:
        return np.zeros(config.steps)
    solar = np.maximum(0, np.sin(np.pi * (hours - 6.5) / 12.0))
    day_variation = np.repeat(
        rng.uniform(0.72, 1.0, config.days),
        int(24 * 60 / config.step_minutes),
    )[: config.steps]
    solar = solar * day_variation * config.renewable_capacity_kw
    wind_noise = rng.normal(0, 1, config.steps)
    wind = np.empty(config.steps)
    wind[0] = 0.45
    for i in range(1, config.steps):
        wind[i] = 0.88 * wind[i - 1] + 0.12 * (0.5 + 0.16 * wind_noise[i])
    wind = np.clip(wind, 0.12, 0.92) * config.renewable_capacity_kw
    if config.renewable_source == "Solar":
        return solar
    if config.renewable_source == "Wind":
        return wind
    return 0.55 * solar + 0.45 * wind


def generate_grid_profile(config: SimulationConfig) -> tuple[np.ndarray, np.ndarray]:
    limit = np.full(config.steps, config.base_grid_limit_kw, dtype=float)
    event = np.zeros(config.steps, dtype=bool)
    if not config.grid_event_enabled:
        return limit, event
    steps_per_day = int(24 * 60 / config.step_minutes)
    start_offset = int(config.grid_event_start_hour * 60 / config.step_minutes)
    duration_steps = max(1, int(config.grid_event_duration_hours * 60 / config.step_minutes))
    event_limit = config.base_grid_limit_kw * (1 - config.grid_event_reduction_pct / 100)
    for day in range(config.days):
        start = day * steps_per_day + start_offset
        end = min(start + duration_steps, (day + 1) * steps_per_day, config.steps)
        if start < config.steps:
            limit[start:end] = event_limit
            event[start:end] = True
    return limit, event


def generate_external_profiles(config: SimulationConfig) -> ExternalProfiles:
    config.validate()
    rng = np.random.default_rng(config.seed + 101)
    price = generate_price_profile(config, rng)
    renewable = generate_renewable_profile(config, rng)
    grid_limit, grid_event = generate_grid_profile(config)
    frame = pd.DataFrame(
        {
            "timestamp": _timestamps(config),
            "price_eur_mwh": price,
            "renewable_kw": renewable,
            "grid_limit_kw": grid_limit,
            "grid_event": grid_event,
        }
    )
    return ExternalProfiles(frame)


def generate_jobs(config: SimulationConfig) -> list[Job]:
    config.validate()
    rng = np.random.default_rng(config.seed)
    flex_rng = np.random.default_rng(config.seed + 1)
    delay_rng = np.random.default_rng(config.seed + 2)
    total_jobs = config.jobs_per_day * config.days
    steps_per_day = int(24 * 60 / config.step_minutes)
    jobs: list[Job] = []
    for job_id in range(1, total_jobs + 1):
        day = int(rng.integers(0, config.days))
        if rng.random() < 0.7:
            hour = float(np.clip(rng.normal(13.0, 4.0), 0, 23.99))
        else:
            hour = float(rng.uniform(0, 24))
        arrival = min(config.steps - 1, day * steps_per_day + int(hour * 60 / config.step_minutes))
        gpus = int(np.clip(round(rng.lognormal(np.log(max(2, config.avg_gpus_per_job)), 0.5)), 1, config.num_gpus))
        duration_h = float(np.clip(rng.gamma(2.1, config.avg_duration_hours / 2.1), 0.5, 10.0))
        duration_steps = max(1.0, duration_h / config.dt_hours)
        p = rng.random()
        if p < config.high_priority_share:
            priority = Priority.HIGH
        elif p < config.high_priority_share + 0.35:
            priority = Priority.MEDIUM
        else:
            priority = Priority.LOW
        flexible = priority != Priority.HIGH and flex_rng.random() < config.flexible_share
        base_slack_h = {Priority.HIGH: 0.5, Priority.MEDIUM: 1.5, Priority.LOW: 2.5}[priority]
        base_slack_steps = int(base_slack_h / config.dt_hours)
        if flexible:
            max_delay_steps = int(config.max_delay_hours / config.dt_hours)
            delay_steps = int(delay_rng.integers(max(1, max_delay_steps // 2), max(2, max_delay_steps + 1))) if max_delay_steps > 0 else 0
        else:
            delay_steps = 0
        deadline = int(arrival + np.ceil(duration_steps) + base_slack_steps + delay_steps)
        utilization = float(rng.uniform(0.68, 0.96))
        jobs.append(
            Job(
                id=job_id,
                arrival_step=arrival,
                gpu_count=gpus,
                duration_steps=duration_steps,
                priority=priority,
                flexible=flexible,
                deadline_step=deadline,
                utilization=utilization,
                remaining_work=duration_steps,
            )
        )
    jobs.sort(key=lambda job: (job.arrival_step, -int(job.priority), job.id))
    return jobs


def read_external_csv(content: bytes, config: SimulationConfig) -> ExternalProfiles:
    frame = pd.read_csv(io.BytesIO(content))
    required = {"price_eur_mwh", "renewable_kw", "grid_limit_kw"}
    missing = required.difference(frame.columns)
    if missing:
        raise ValueError("CSV mora da sadrzi kolone price_eur_mwh, renewable_kw i grid_limit_kw.")
    if len(frame) < config.steps:
        raise ValueError(f"CSV mora da ima najmanje {config.steps} redova za izabranu simulaciju.")
    frame = frame.iloc[: config.steps].copy()
    if "timestamp" in frame.columns:
        frame["timestamp"] = pd.to_datetime(frame["timestamp"], errors="raise")
        if not frame["timestamp"].is_monotonic_increasing:
            raise ValueError("Timestamp kolona mora da bude rastuca.")
        if len(frame) > 1:
            expected = pd.Timedelta(minutes=config.step_minutes)
            diffs = frame["timestamp"].diff().dropna()
            if not (diffs == expected).all():
                raise ValueError("Razmak izmedju timestamp vrednosti ne odgovara koraku simulacije.")
    else:
        frame.insert(0, "timestamp", _timestamps(config))
    for column in ["price_eur_mwh", "renewable_kw", "grid_limit_kw"]:
        frame[column] = pd.to_numeric(frame[column], errors="raise")
    if frame[["price_eur_mwh", "renewable_kw", "grid_limit_kw"]].isna().any().any():
        raise ValueError("CSV ne sme da sadrzi prazne numericke vrednosti.")
    if (frame["renewable_kw"] < 0).any():
        raise ValueError("Obnovljiva snaga ne moze biti negativna.")
    if (frame["grid_limit_kw"] <= 0).any():
        raise ValueError("Mrezni limit mora biti pozitivan.")
    if "grid_event" not in frame.columns:
        frame["grid_event"] = frame["grid_limit_kw"] < config.base_grid_limit_kw
    else:
        values = frame["grid_event"]
        if values.dtype == bool:
            frame["grid_event"] = values
        else:
            normalized = values.astype(str).str.strip().str.lower()
            allowed = {"true", "false", "1", "0", "yes", "no"}
            if not normalized.isin(allowed).all():
                raise ValueError("Kolona grid_event sadrzi nevalidne vrednosti.")
            frame["grid_event"] = normalized.isin({"true", "1", "yes"})
    return ExternalProfiles(frame[["timestamp", "price_eur_mwh", "renewable_kw", "grid_limit_kw", "grid_event"]])


def csv_template(config: SimulationConfig) -> bytes:
    return generate_external_profiles(config).frame.to_csv(index=False).encode("utf-8")
