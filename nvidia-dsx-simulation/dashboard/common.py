from __future__ import annotations

from time import perf_counter

import pandas as pd
import streamlit as st

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult, run_simulation
from simulator.profiles import ExternalProfiles
from simulator.scenarios import scenario_config

MODES = ["Baseline", "Workload Flex", "Full Flex"]

def pct(value: float) -> str:
    return f"{value:.1f}%"

def money(value: float) -> str:
    return f"{value:,.0f} EUR"

def kw(value: float) -> str:
    return f"{value:,.1f} kW"

def hours(value: float) -> str:
    return f"{value:.2f} h"

def apply_config(cfg: SimulationConfig) -> None:
    values = {
        "days": cfg.days,
        "step_minutes": cfg.step_minutes,
        "num_gpus": cfg.num_gpus,
        "gpu_max_power_kw": cfg.gpu_max_power_kw,
        "gpu_idle_power_kw": cfg.gpu_idle_power_kw,
        "pue": cfg.pue,
        "jobs_per_day": cfg.jobs_per_day,
        "avg_gpus_per_job": cfg.avg_gpus_per_job,
        "avg_duration_hours": cfg.avg_duration_hours,
        "flexible_share_pct": int(cfg.flexible_share * 100),
        "high_priority_share_pct": int(cfg.high_priority_share * 100),
        "max_delay_hours": cfg.max_delay_hours,
        "base_grid_limit_kw": cfg.base_grid_limit_kw,
        "grid_event_enabled": cfg.grid_event_enabled,
        "grid_event_start_hour": cfg.grid_event_start_hour,
        "grid_event_duration_hours": cfg.grid_event_duration_hours,
        "grid_event_reduction_pct": cfg.grid_event_reduction_pct,
        "renewable_source": cfg.renewable_source,
        "renewable_capacity_kw": cfg.renewable_capacity_kw,
        "price_profile": cfg.price_profile,
        "constant_price_eur_mwh": cfg.constant_price_eur_mwh,
        "high_price_threshold_eur_mwh": cfg.high_price_threshold_eur_mwh,
        "enable_workload_shifting": cfg.enable_workload_shifting,
        "enable_power_capping": cfg.enable_power_capping,
        "renewable_aware": cfg.renewable_aware,
        "grid_response": cfg.grid_response,
        "peak_shaving_target_pct": int(cfg.peak_shaving_target_ratio * 100),
        "min_power_cap_pct": int(cfg.min_power_cap_ratio * 100),
        "performance_penalty_alpha": cfg.performance_penalty_alpha,
        "priority_weight": cfg.priority_weight,
        "deadline_weight": cfg.deadline_weight,
        "renewable_weight": cfg.renewable_weight,
        "price_weight": cfg.price_weight,
        "seed": cfg.seed,
    }
    for key, value in values.items():
        st.session_state[key] = value

def apply_scenario(name: str) -> None:
    apply_config(scenario_config(name))

def make_config() -> SimulationConfig:
    return SimulationConfig(
        days=int(st.session_state.days),
        step_minutes=int(st.session_state.step_minutes),
        seed=int(st.session_state.seed),
        num_gpus=int(st.session_state.num_gpus),
        gpu_max_power_kw=float(st.session_state.gpu_max_power_kw),
        gpu_idle_power_kw=float(st.session_state.gpu_idle_power_kw),
        pue=float(st.session_state.pue),
        jobs_per_day=int(st.session_state.jobs_per_day),
        avg_gpus_per_job=int(st.session_state.avg_gpus_per_job),
        avg_duration_hours=float(st.session_state.avg_duration_hours),
        flexible_share=float(st.session_state.flexible_share_pct) / 100,
        high_priority_share=float(st.session_state.high_priority_share_pct) / 100,
        max_delay_hours=float(st.session_state.max_delay_hours),
        base_grid_limit_kw=float(st.session_state.base_grid_limit_kw),
        grid_event_enabled=bool(st.session_state.grid_event_enabled),
        grid_event_start_hour=int(st.session_state.grid_event_start_hour),
        grid_event_duration_hours=float(st.session_state.grid_event_duration_hours),
        grid_event_reduction_pct=float(st.session_state.grid_event_reduction_pct),
        renewable_source=str(st.session_state.renewable_source),
        renewable_capacity_kw=float(st.session_state.renewable_capacity_kw),
        price_profile=str(st.session_state.price_profile),
        constant_price_eur_mwh=float(st.session_state.constant_price_eur_mwh),
        high_price_threshold_eur_mwh=float(st.session_state.high_price_threshold_eur_mwh),
        enable_workload_shifting=bool(st.session_state.enable_workload_shifting),
        enable_power_capping=bool(st.session_state.enable_power_capping),
        renewable_aware=bool(st.session_state.renewable_aware),
        grid_response=bool(st.session_state.grid_response),
        peak_shaving_target_ratio=float(st.session_state.peak_shaving_target_pct) / 100,
        min_power_cap_ratio=float(st.session_state.min_power_cap_pct) / 100,
        performance_penalty_alpha=float(st.session_state.performance_penalty_alpha),
        priority_weight=float(st.session_state.priority_weight),
        deadline_weight=float(st.session_state.deadline_weight),
        renewable_weight=float(st.session_state.renewable_weight),
        price_weight=float(st.session_state.price_weight),
    )

def run_all(config: SimulationConfig, external: ExternalProfiles) -> dict[str, SimulationResult]:
    return {mode: run_simulation(config, mode, external) for mode in MODES}

def run_all_timed(config: SimulationConfig, external: ExternalProfiles) -> tuple[dict[str, SimulationResult], dict[str, float | int | str]]:
    started = perf_counter()
    results = run_all(config, external)
    elapsed = perf_counter() - started
    first = next(iter(results.values()))
    return results, {
        "horizon_hours": config.days * 24,
        "horizon_days": config.days,
        "step_minutes": config.step_minutes,
        "steps": config.steps,
        "generated_jobs": len(first.jobs),
        "modes": len(results),
        "scheduler_decisions": sum(len(result.timeseries) for result in results.values()),
        "execution_seconds": elapsed,
        "status": "COMPLETED",
    }

def windowed(frame: pd.DataFrame, selected: str) -> pd.DataFrame:
    if selected == "Ceo period":
        return frame
    requested = int(selected.split()[0])
    start = frame["timestamp"].min()
    return frame[frame["timestamp"] < start + pd.Timedelta(hours=requested)]

def config_table(cfg: SimulationConfig) -> pd.DataFrame:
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
            ["Trajanje simulacije", f"{cfg.days} dana"],
            ["Vremenski korak", f"{cfg.step_minutes} min"],
            ["Broj GPU uređaja", cfg.num_gpus],
            ["GPU maksimalna snaga", f"{cfg.gpu_max_power_kw:.2f} kW"],
            ["GPU idle snaga", f"{cfg.gpu_idle_power_kw:.2f} kW"],
            ["PUE", f"{cfg.pue:.2f}"],
            ["Poslova dnevno", cfg.jobs_per_day],
            ["Prosečan broj GPU po poslu", cfg.avg_gpus_per_job],
            ["Prosečno trajanje", f"{cfg.avg_duration_hours:.2f} h"],
            ["Fleksibilni poslovi", pct(cfg.flexible_share * 100)],
            ["Poslovi visokog prioriteta", pct(cfg.high_priority_share * 100)],
            ["Maksimalno odlaganje", f"{cfg.max_delay_hours:.1f} h"],
            ["Osnovni limit mreže", kw(cfg.base_grid_limit_kw)],
            ["Grid događaj", "Uključen" if cfg.grid_event_enabled else "Isključen"],
            ["Obnovljivi izvor", source_labels.get(cfg.renewable_source, cfg.renewable_source)],
            ["Kapacitet OIE", kw(cfg.renewable_capacity_kw)],
            ["Profil cene", price_labels.get(cfg.price_profile, cfg.price_profile)],
            ["Prag visoke cene", f"{cfg.high_price_threshold_eur_mwh:.0f} EUR/MWh"],
            ["Ciljani peak", pct(cfg.peak_shaving_target_ratio * 100)],
            ["Minimalni power cap", pct(cfg.min_power_cap_ratio * 100)],
        ],
        columns=["Parametar", "Vrednost"],
    )

def initialize_state() -> None:
    # A code reload can preserve the marker while Streamlit discards widget
    # keys (for example after removing the sidebar). Rebuild defaults whenever
    # a required model key is missing instead of letting make_config fail.
    if "scenario_initialized" in st.session_state and "days" in st.session_state:
        # The thesis UI uses one fixed 15-minute resolution so all scenarios
        # remain directly comparable and the sidebar stays compact.
        st.session_state["step_minutes"] = 15
        if st.session_state.pop("redirect_to_results", False):
            st.session_state["navigation"] = "Rezultati"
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
        if st.session_state.get("navigation") in navigation_aliases:
            st.session_state["navigation"] = navigation_aliases[st.session_state["navigation"]]
        if st.session_state.get("scenario_choice") in scenario_aliases:
            st.session_state["scenario_choice"] = scenario_aliases[st.session_state["scenario_choice"]]
        if st.session_state.get("data_source") == "Generisani profili":
            st.session_state["data_source"] = "Generisani profil"
        if st.session_state.get("scenario_choice") not in {"Balansiran", "Grid događaj", "Visoka cena", "Visoki obnovljivi izvori"}:
            st.session_state["scenario_choice"] = "Balansiran"
        st.session_state.setdefault("scenario_profile", st.session_state.get("scenario_choice", "Balansiran"))
        for key in ("overview_metric", "energy_view", "compare_metric"):
            if st.session_state.get(key) in widget_aliases:
                st.session_state[key] = widget_aliases[st.session_state[key]]
        return
    apply_scenario("Balansiran")
    st.session_state["step_minutes"] = 15
    st.session_state["scenario_initialized"] = True
    st.session_state["scenario_choice"] = "Balansiran"
    st.session_state["data_source"] = "Generisani profil"
    st.session_state["scenario_profile"] = "Balansiran"
    st.session_state["navigation"] = "Eksperiment"
