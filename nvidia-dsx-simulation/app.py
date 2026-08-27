from __future__ import annotations

import streamlit as st

from dashboard.common import initialize_state, make_config, run_all_timed
from dashboard.right_panel import render_right_panel
from dashboard.router import render_main_page
from dashboard.sidebar import render_navigation_tabs, render_sidebar
from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.metrics import compare_summaries
from simulator.profiles import ExternalProfiles, generate_external_profiles
from ui import apply_theme, notice, run_summary_panel, topbar


st.set_page_config(page_title="DSX Flex Lab", page_icon=None, layout="wide", initial_sidebar_state="expanded")
apply_theme()

initialize_state()
render_sidebar()
navigation = render_navigation_tabs()
current_config = make_config()
try:
    current_config.validate()
except ValueError as exc:
    st.error(str(exc))
    st.stop()

if "results" not in st.session_state:
    initial_external = generate_external_profiles(current_config)
    initial_results, run_summary = run_all_timed(current_config, initial_external)
    st.session_state["results"] = initial_results
    st.session_state["run_summary"] = run_summary
    st.session_state["last_config"] = current_config
    st.session_state["last_external"] = initial_external

active_config: SimulationConfig = st.session_state["last_config"]
active_external: ExternalProfiles = st.session_state["last_external"]
results: dict[str, SimulationResult] = st.session_state["results"]
comparison = compare_summaries(results["Baseline"].summary, results["Full Flex"].summary)
scenario_label = st.session_state.get("scenario_choice", "Balansiran")

main_col, right_col = st.columns([5.7, 1.55], gap="large")
with right_col:
    render_right_panel(current_config, active_config, results)

with main_col:
    topbar(
        "Eksperimentalna analiza fleksibilne potrošnje AI data centra",
        "Diskretna simulacija poredi standardni rad, pomeranje poslova i kombinovano upravljanje workload-om i GPU snagom pri istim ulaznim uslovima.",
        [
            "MODEL DSX-FLEX/1",
            f"SCN {scenario_label}",
            f"N_GPU {active_config.num_gpus}",
            f"T {active_config.days} d",
            f"dt {active_config.step_minutes} min",
            f"seed {active_config.seed}",
        ],
    )
    if current_config != active_config:
        notice("Parametri modela su izmenjeni. Rezultati u radnom prostoru pripadaju poslednjem pokrenutom eksperimentu.", "warning")
    run_summary_panel(st.session_state.get("run_summary"))
    render_main_page(navigation, results, active_config, active_external, comparison, scenario_label)
