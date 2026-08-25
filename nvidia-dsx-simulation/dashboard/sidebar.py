from __future__ import annotations

import streamlit as st

from simulator.scenarios import SCENARIOS
from .common import apply_scenario


NAVIGATION = ["Pregled", "Konfiguracija", "Poslovi", "Energetika", "Poredjenje", "Analiza", "Izvestaj", "Metod"]


def render_sidebar() -> str:
    with st.sidebar:
        st.markdown(
            """
            <div class="side-brand">
                <div class="side-brand-mark">Simulation workbench</div>
                <div class="side-brand-title">DSX Flex Lab</div>
                <div class="side-brand-subtitle">Diskretni model upravljanja snagom i AI workload-om</div>
            </div>
            """,
            unsafe_allow_html=True,
        )
        st.markdown('<div class="side-section">01 / Radni prikaz</div>', unsafe_allow_html=True)
        navigation = st.radio(
            "Navigacija",
            NAVIGATION,
            key="navigation",
            label_visibility="collapsed",
            format_func=lambda item: f"{NAVIGATION.index(item) + 1:02d}  {item}",
        )

        st.markdown('<div class="side-section">02 / Eksperimentalni scenario</div>', unsafe_allow_html=True)
        scenario = st.selectbox("Scenario", list(SCENARIOS), key="scenario_choice", label_visibility="collapsed")
        if st.button("Primeni scenario", width="stretch"):
            apply_scenario(scenario)
            st.rerun()

        st.markdown('<div class="side-section">03 / Parametri modela</div>', unsafe_allow_html=True)
        with st.expander("Eksperiment", expanded=True):
            a, b = st.columns(2)
            with a:
                st.number_input("Trajanje [d]", 1, 14, key="days")
            with b:
                st.selectbox("Korak dt", [5, 10, 15, 30, 60], key="step_minutes", format_func=lambda value: f"{value} min")
            st.number_input("Random seed", 0, 999999, key="seed")

        with st.expander("GPU klaster", expanded=True):
            st.slider("Broj GPU uredjaja", 8, 1024, step=8, key="num_gpus")
            a, b = st.columns(2)
            with a:
                st.number_input("Pmax [kW/GPU]", 0.25, 1.20, step=0.01, key="gpu_max_power_kw")
            with b:
                st.number_input("Pidle [kW/GPU]", 0.02, 0.30, step=0.01, key="gpu_idle_power_kw")
            st.slider("PUE", 1.0, 1.8, step=0.01, key="pue")

        with st.expander("AI workload", expanded=False):
            st.slider("Poslova dnevno", 5, 150, key="jobs_per_day")
            st.slider("GPU po poslu, prosek", 1, 64, key="avg_gpus_per_job")
            st.slider("Trajanje posla [h], prosek", 0.5, 8.0, step=0.25, key="avg_duration_hours")
            st.slider("Fleksibilni poslovi [%]", 0, 90, key="flexible_share_pct")
            st.slider("Visok prioritet [%]", 0, 80, key="high_priority_share_pct")
            st.slider("Maksimalno odlaganje [h]", 0.0, 12.0, step=0.5, key="max_delay_hours")

        with st.expander("Mreza i energija", expanded=False):
            st.selectbox("Profil cene", ["Time-of-use", "Synthetic market", "Constant"], key="price_profile")
            if st.session_state.price_profile == "Constant":
                st.slider("Cena [EUR/MWh]", 20.0, 250.0, step=5.0, key="constant_price_eur_mwh")
            st.slider("Prag visoke cene [EUR/MWh]", 50.0, 220.0, step=5.0, key="high_price_threshold_eur_mwh")
            st.selectbox("Obnovljivi izvor", ["None", "Solar", "Wind", "Solar + Wind"], key="renewable_source")
            st.slider("Kapacitet OIE [kW]", 0.0, 250.0, step=5.0, key="renewable_capacity_kw")
            st.slider("Osnovni limit mreze [kW]", 20.0, 500.0, step=5.0, key="base_grid_limit_kw")
            st.toggle("Aktiviraj grid dogadjaj", key="grid_event_enabled")
            if st.session_state.grid_event_enabled:
                st.slider("Pocetak [h]", 0, 23, key="grid_event_start_hour")
                st.slider("Trajanje [h]", 0.5, 8.0, step=0.5, key="grid_event_duration_hours")
                st.slider("Redukcija limita [%]", 5.0, 70.0, step=5.0, key="grid_event_reduction_pct")

        with st.expander("DSX Flex kontroler", expanded=False):
            st.toggle("Workload shifting", key="enable_workload_shifting")
            st.toggle("GPU power capping", key="enable_power_capping")
            st.toggle("Renewable-aware scheduling", key="renewable_aware")
            st.toggle("Grid response", key="grid_response")
            st.slider("Ciljani peak [%]", 50, 100, key="peak_shaving_target_pct")
            st.slider("Minimalni power cap [%]", 30, 100, key="min_power_cap_pct")

        with st.expander("Koeficijenti schedulera", expanded=False):
            st.slider("Performance alpha", 0.2, 3.0, step=0.1, key="performance_penalty_alpha")
            st.slider("Prioritet wp", 0.0, 120.0, step=5.0, key="priority_weight")
            st.slider("Rok wd", 0.0, 150.0, step=5.0, key="deadline_weight")
            st.slider("OIE wr", 0.0, 60.0, step=2.0, key="renewable_weight")
            st.slider("Cena wc", 0.0, 60.0, step=2.0, key="price_weight")
    return navigation