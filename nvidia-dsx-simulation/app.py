from __future__ import annotations

import streamlit as st

from dashboard.common import initialize_state, make_config, run_all
from dashboard.right_panel import render_right_panel
from dashboard.router import render_main_page
from dashboard.sidebar import render_sidebar
from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.metrics import compare_summaries
from simulator.profiles import ExternalProfiles, generate_external_profiles
from ui import apply_theme, notice, topbar


st.set_page_config(page_title="DSX Flex Simulator", page_icon=None, layout="wide", initial_sidebar_state="expanded")
apply_theme()

initialize_state()
navigation = render_sidebar()
current_config = make_config()
try:
    current_config.validate()
except ValueError as exc:
    st.error(str(exc))
    st.stop()

if "results" not in st.session_state:
    initial_external = generate_external_profiles(current_config)
    st.session_state["results"] = run_all(current_config, initial_external)
    st.session_state["last_config"] = current_config
    st.session_state["last_external"] = initial_external

active_config: SimulationConfig = st.session_state["last_config"]
active_external: ExternalProfiles = st.session_state["last_external"]
results: dict[str, SimulationResult] = st.session_state["results"]
comparison = compare_summaries(results["Baseline"].summary, results["Full Flex"].summary)
scenario_label = st.session_state.get("scenario_choice", "Balansiran")

main_col, right_col = st.columns([5.15, 1.42], gap="large")
with right_col:
    render_right_panel(current_config, active_config, results)

with main_col:
    topbar(
        "Simulacija fleksibilnog AI data centra",
        "Poredjenje standardnog rada, pomeranja AI poslova i kombinovanog Flex upravljanja snagom u istim energetskim uslovima.",
        [scenario_label, f"{active_config.num_gpus} GPU", f"{active_config.days} dana", f"korak {active_config.step_minutes} min"],
    )
    if current_config != active_config:
        notice("Parametri u levom panelu su promenjeni. Prikazani rezultati pripadaju poslednjoj pokrenutoj simulaciji.", "warning")
    render_main_page(navigation, results, active_config, active_external, comparison, scenario_label)
