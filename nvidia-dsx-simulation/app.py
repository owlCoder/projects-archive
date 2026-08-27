from __future__ import annotations

import streamlit as st

from dashboard.common import initialize_state, make_config
from dashboard.router import render_main_page
from dashboard.sidebar import render_navigation_tabs
from simulator.config import SimulationConfig
from simulator.metrics import compare_summaries
from ui import apply_theme, run_summary_panel, topbar


st.set_page_config(
    page_title="DSX-Flex | Simulacioni laboratorijum",
    page_icon=None,
    layout="wide",
    initial_sidebar_state="collapsed",
)
apply_theme()
initialize_state()

navigation = render_navigation_tabs()
current_config = make_config()
try:
    current_config.validate()
except ValueError as exc:
    st.error(str(exc))
    st.stop()

active_config: SimulationConfig = st.session_state.get("last_config", current_config)
active_external = st.session_state.get("last_external")
results = st.session_state.get("results")
comparison = (
    compare_summaries(results["Baseline"].summary, results["Full Flex"].summary)
    if results
    else None
)
scenario_label = st.session_state.get("scenario_choice", "Balansiran")

topbar(
    "DSX-Flex simulacioni laboratorijum",
    "Reproduktivna analiza fleksibilne potrošnje GPU data centra kroz tri kontrolna režima.",
    [
        "MODEL DSX-FLEX/1",
        f"SCENARIO {scenario_label}",
        f"GPU {active_config.num_gpus}",
        f"HORIZONT {active_config.days} d",
        f"KORAK {active_config.step_minutes} min",
        f"SEED {active_config.seed}",
    ],
)

if navigation == "Rezultati" and st.session_state.get("run_summary"):
    run_summary_panel(st.session_state["run_summary"])

render_main_page(
    navigation,
    results,
    current_config,
    active_config,
    active_external,
    comparison,
    scenario_label,
)
