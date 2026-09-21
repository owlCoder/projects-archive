from __future__ import annotations

import hashlib
import json
from dataclasses import asdict
from time import perf_counter

import pandas as pd
import streamlit as st

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult, run_simulation
from simulator.profiles import ExternalProfiles, PUBLIC_PROFILE_LABEL, generate_jobs
from simulator.scenarios import scenario_config


MODES = ("Baseline", "Workload Flex", "Full Flex")
SCENARIOS = ("Balansiran", "Grid događaj", "Visoka cena", "Visoki obnovljivi izvori")
DEFAULT_CONFIG_VERSION = 2


def pct(value: float) -> str:
    return f"{value:.1f}%"


def money(value: float) -> str:
    return f"{value:,.0f} EUR"


def kw(value: float) -> str:
    return f"{value:,.1f} kW"


def hours(value: float) -> str:
    return f"{value:.2f} h"


def apply_config(config: SimulationConfig) -> None:
    values = {
        "days": config.days,
        "step_minutes": config.step_minutes,
        "num_gpus": config.num_gpus,
        "gpu_max_power_kw": config.gpu_max_power_kw,
        "gpu_idle_power_kw": config.gpu_idle_power_kw,
        "pue": config.pue,
        "jobs_per_day": config.jobs_per_day,
        "avg_gpus_per_job": config.avg_gpus_per_job,
        "avg_duration_hours": config.avg_duration_hours,
        "flexible_share_pct": int(config.flexible_share * 100),
        "high_priority_share_pct": int(config.high_priority_share * 100),
        "max_delay_hours": config.max_delay_hours,
        "base_grid_limit_kw": config.base_grid_limit_kw,
        "grid_event_enabled": config.grid_event_enabled,
        "grid_event_start_hour": config.grid_event_start_hour,
        "grid_event_duration_hours": config.grid_event_duration_hours,
        "grid_event_reduction_pct": config.grid_event_reduction_pct,
        "renewable_source": config.renewable_source,
        "renewable_capacity_kw": config.renewable_capacity_kw,
        "price_profile": config.price_profile,
        "constant_price_eur_mwh": config.constant_price_eur_mwh,
        "high_price_threshold_eur_mwh": config.high_price_threshold_eur_mwh,
        "enable_workload_shifting": config.enable_workload_shifting,
        "enable_power_capping": config.enable_power_capping,
        "renewable_aware": config.renewable_aware,
        "grid_response": config.grid_response,
        "peak_shaving_target_pct": int(config.peak_shaving_target_ratio * 100),
        "min_power_cap_pct": int(config.min_power_cap_ratio * 100),
        "performance_penalty_alpha": config.performance_penalty_alpha,
        "priority_weight": config.priority_weight,
        "deadline_weight": config.deadline_weight,
        "renewable_weight": config.renewable_weight,
        "price_weight": config.price_weight,
        "seed": config.seed,
    }
    st.session_state.update(values)


def apply_scenario(name: str) -> None:
    apply_config(scenario_config(name))


def make_config() -> SimulationConfig:
    state = st.session_state
    return SimulationConfig(
        days=int(state.days),
        step_minutes=int(state.step_minutes),
        seed=int(state.seed),
        num_gpus=int(state.num_gpus),
        gpu_max_power_kw=float(state.gpu_max_power_kw),
        gpu_idle_power_kw=float(state.gpu_idle_power_kw),
        pue=float(state.pue),
        jobs_per_day=int(state.jobs_per_day),
        avg_gpus_per_job=int(state.avg_gpus_per_job),
        avg_duration_hours=float(state.avg_duration_hours),
        flexible_share=float(state.flexible_share_pct) / 100,
        high_priority_share=float(state.high_priority_share_pct) / 100,
        max_delay_hours=float(state.max_delay_hours),
        base_grid_limit_kw=float(state.base_grid_limit_kw),
        grid_event_enabled=bool(state.grid_event_enabled),
        grid_event_start_hour=int(state.grid_event_start_hour),
        grid_event_duration_hours=float(state.grid_event_duration_hours),
        grid_event_reduction_pct=float(state.grid_event_reduction_pct),
        renewable_source=str(state.renewable_source),
        renewable_capacity_kw=float(state.renewable_capacity_kw),
        price_profile=str(state.price_profile),
        constant_price_eur_mwh=float(state.constant_price_eur_mwh),
        high_price_threshold_eur_mwh=float(state.high_price_threshold_eur_mwh),
        enable_workload_shifting=bool(state.enable_workload_shifting),
        enable_power_capping=bool(state.enable_power_capping),
        renewable_aware=bool(state.renewable_aware),
        grid_response=bool(state.grid_response),
        peak_shaving_target_ratio=float(state.peak_shaving_target_pct) / 100,
        min_power_cap_ratio=float(state.min_power_cap_pct) / 100,
        performance_penalty_alpha=float(state.performance_penalty_alpha),
        priority_weight=float(state.priority_weight),
        deadline_weight=float(state.deadline_weight),
        renewable_weight=float(state.renewable_weight),
        price_weight=float(state.price_weight),
    )


def config_fingerprint(config: SimulationConfig) -> str:
    payload = json.dumps(asdict(config), sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:12].upper()


def run_all(config: SimulationConfig, external: ExternalProfiles) -> dict[str, SimulationResult]:
    workload = generate_jobs(config)
    return {
        mode: run_simulation(config, mode, external, jobs=workload)
        for mode in MODES
    }


def run_all_timed(
    config: SimulationConfig,
    external: ExternalProfiles,
) -> tuple[dict[str, SimulationResult], dict[str, float | int | str]]:
    started = perf_counter()
    results = run_all(config, external)
    elapsed = perf_counter() - started
    first = results[MODES[0]]
    return results, {
        "horizon_hours": config.days * 24,
        "horizon_days": config.days,
        "step_minutes": config.step_minutes,
        "steps": config.steps,
        "generated_jobs": len(first.jobs),
        "modes": len(results),
        "scheduler_decisions": config.steps * len(results),
        "execution_seconds": elapsed,
        "status": "COMPLETED",
    }


def windowed(frame: pd.DataFrame, selected: str) -> pd.DataFrame:
    if selected == "Ceo period":
        return frame
    requested = int(selected.split()[0])
    start = frame["timestamp"].min()
    return frame[frame["timestamp"] < start + pd.Timedelta(hours=requested)]


def config_table(config: SimulationConfig) -> pd.DataFrame:
    source_labels = {
        "None": "Bez izvora",
        "Solar": "Sunce",
        "Wind": "Vetar",
        "Solar + Wind": "Sunce + vetar",
    }
    price_labels = {
        "Time-of-use": "Vremenski tarifni profil",
        "Synthetic market": "Sintetičko tržište",
        "Constant": "Konstantna cena",
    }
    return pd.DataFrame(
        [
            ["Trajanje simulacije", f"{config.days} dana"],
            ["Vremenski korak", f"{config.step_minutes} min"],
            ["Broj GPU uređaja", config.num_gpus],
            ["GPU maksimalna snaga", f"{config.gpu_max_power_kw:.2f} kW"],
            ["GPU snaga u stanju mirovanja", f"{config.gpu_idle_power_kw:.2f} kW"],
            ["PUE", f"{config.pue:.2f}"],
            ["Poslova dnevno", config.jobs_per_day],
            ["Prosečan broj GPU po poslu", config.avg_gpus_per_job],
            ["Prosečno trajanje", f"{config.avg_duration_hours:.2f} h"],
            ["Fleksibilni poslovi", pct(config.flexible_share * 100)],
            ["Poslovi visokog prioriteta", pct(config.high_priority_share * 100)],
            ["Maksimalno odlaganje", f"{config.max_delay_hours:.1f} h"],
            ["Osnovni limit mreže", kw(config.base_grid_limit_kw)],
            ["Mrežni događaj", "Uključen" if config.grid_event_enabled else "Isključen"],
            ["Obnovljivi izvor", source_labels.get(config.renewable_source, config.renewable_source)],
            ["Kapacitet OIE", kw(config.renewable_capacity_kw)],
            ["Profil cene", price_labels.get(config.price_profile, config.price_profile)],
            ["Prag visoke cene", f"{config.high_price_threshold_eur_mwh:.0f} EUR/MWh"],
            ["Cilj smanjenja vršne snage", pct(config.peak_shaving_target_ratio * 100)],
            ["Minimalno ograničenje snage", pct(config.min_power_cap_ratio * 100)],
            ["Početno stanje generatora", config.seed],
        ],
        columns=["Parametar", "Vrednost"],
    )


def _migrate_legacy_state() -> None:
    navigation_aliases = {
        "Pregled": "Rezultati",
        "Poredjenje": "Rezultati",
        "Poređenje": "Rezultati",
        "Inspektor": "Rezultati",
        "Energetika": "Rezultati",
        "Analiza": "Rezultati",
        "Izveštaj": "Rezultati",
        "Metod": "Eksperiment",
    }
    scenario_aliases = {"Grid dogadjaj": "Grid događaj"}
    widget_aliases = {
        "Snaga mreze": "Snaga mreže",
        "GPU iskoriscenje": "GPU iskorišćenje",
        "Mreza": "Mreža",
        "Peak mreze [kW]": "Peak mreže [kW]",
        "Energija mreze [kWh]": "Energija mreže [kWh]",
        "Prosecno kasnjenje [h]": "Prosečno kašnjenje [h]",
    }
    state = st.session_state
    navigation = state.get("navigation")
    if navigation in navigation_aliases:
        state["navigation"] = navigation_aliases[navigation]
    scenario = state.get("scenario_choice")
    if scenario in scenario_aliases:
        state["scenario_choice"] = scenario_aliases[scenario]
    if state.get("data_source") == "Generisani profili":
        state["data_source"] = "Generisani profil"
    if state.get("scenario_choice") not in SCENARIOS:
        state["scenario_choice"] = "Balansiran"
    for key in ("overview_metric", "energy_view", "compare_metric"):
        if state.get(key) in widget_aliases:
            state[key] = widget_aliases[state[key]]


def initialize_state() -> None:
    state = st.session_state
    required_keys = {
        "days",
        "step_minutes",
        "num_gpus",
        "jobs_per_day",
        "base_grid_limit_kw",
        "seed",
    }
    needs_defaults = "scenario_initialized" not in state or not required_keys.issubset(state.keys())
    if needs_defaults:
        apply_scenario("Balansiran")
        state["scenario_initialized"] = True
        state["scenario_choice"] = "Balansiran"
        state["scenario_profile"] = "Balansiran"
        state["data_source"] = PUBLIC_PROFILE_LABEL
        state["navigation"] = "Eksperiment"
        state["default_config_version"] = DEFAULT_CONFIG_VERSION
    else:
        _migrate_legacy_state()
        if state.get("default_config_version", 0) < DEFAULT_CONFIG_VERSION:
            apply_scenario("Balansiran")
            state["scenario_choice"] = "Balansiran"
            state["scenario_profile"] = "Balansiran"
            state["data_source"] = PUBLIC_PROFILE_LABEL
            state["default_config_version"] = DEFAULT_CONFIG_VERSION
        else:
            state.setdefault("scenario_profile", state.get("scenario_choice", "Balansiran"))

    if state.pop("redirect_to_results", False):
        state["navigation"] = "Rezultati"
