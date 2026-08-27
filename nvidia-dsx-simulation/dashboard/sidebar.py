from __future__ import annotations

import streamlit as st

from simulator.scenarios import SCENARIOS
from .common import apply_scenario
from ui import html_block


NAVIGATION = ["Pregled", "Inspektor", "Konfiguracija", "Poslovi", "Energetika", "Poređenje", "Analiza", "Izveštaj", "Metod"]


def render_navigation_tabs() -> str:
    html_block('<div class="main-tabs-anchor"></div>')
    return st.radio(
        "Radni prikaz",
        NAVIGATION,
        key="navigation",
        horizontal=True,
        label_visibility="collapsed",
    )


def render_sidebar() -> None:
    with st.sidebar:
        html_block(
            """
            <div class="side-brand">
                <div class="side-brand-mark">Simulaciona radna površina</div>
                <div class="side-brand-title">DSX Flex Lab</div>
                <div class="side-brand-subtitle">Diskretni model upravljanja snagom i AI workload-om</div>
            </div>
            """,
        )
        html_block('<div class="side-section">01 / Eksperimentalni scenario</div>')
        scenario = st.selectbox("Scenario", list(SCENARIOS), key="scenario_choice", label_visibility="collapsed")
        if st.button("Primeni scenario", width="stretch"):
            apply_scenario(scenario)
            st.rerun()

        html_block('<div class="side-section">02 / Parametri modela</div>')
        with st.expander("Eksperiment", expanded=True):
            a, b = st.columns(2)
            with a:
                st.number_input("Trajanje [d]", 1, 14, key="days")
            with b:
                st.selectbox("Korak dt", [5, 10, 15, 30, 60], key="step_minutes", format_func=lambda value: f"{value} min")
            st.number_input("Random seed", 0, 999999, key="seed")

        with st.expander("GPU klaster", expanded=True):
            st.slider("Broj GPU uređaja", 8, 1024, step=8, key="num_gpus")
            a, b = st.columns(2)
            with a:
                st.number_input("Pmax [kW/GPU]", 0.25, 1.20, step=0.01, key="gpu_max_power_kw")
            with b:
                st.number_input("Pidle [kW/GPU]", 0.02, 0.30, step=0.01, key="gpu_idle_power_kw")
            st.slider("PUE", 1.0, 1.8, step=0.01, key="pue")

        with st.expander("AI opterećenje", expanded=False):
            st.slider("Poslova dnevno", 5, 150, key="jobs_per_day")
            st.slider("GPU po poslu, prosek", 1, 64, key="avg_gpus_per_job")
            st.slider("Trajanje posla [h], prosek", 0.5, 8.0, step=0.25, key="avg_duration_hours")
            st.slider("Fleksibilni poslovi [%]", 0, 90, key="flexible_share_pct")
            st.slider("Visok prioritet [%]", 0, 80, key="high_priority_share_pct")
            st.slider("Maksimalno odlaganje [h]", 0.0, 12.0, step=0.5, key="max_delay_hours")

        with st.expander("Mreža i energija", expanded=False):
            st.selectbox(
                "Profil cene",
                ["Time-of-use", "Synthetic market", "Constant"],
                format_func={
                    "Time-of-use": "Vremenski tarifni profil",
                    "Synthetic market": "Sintetičko tržište",
                    "Constant": "Konstantna cena",
                }.get,
                key="price_profile",
            )
            if st.session_state.price_profile == "Constant":
                st.slider("Cena [EUR/MWh]", 20.0, 250.0, step=5.0, key="constant_price_eur_mwh")
            st.slider("Prag visoke cene [EUR/MWh]", 50.0, 220.0, step=5.0, key="high_price_threshold_eur_mwh")
            st.selectbox(
                "Obnovljivi izvor",
                ["None", "Solar", "Wind", "Solar + Wind"],
                format_func={
                    "None": "Bez izvora",
                    "Solar": "Sunce",
                    "Wind": "Vetar",
                    "Solar + Wind": "Sunce + vetar",
                }.get,
                key="renewable_source",
            )
            st.slider("Kapacitet OIE [kW]", 0.0, 250.0, step=5.0, key="renewable_capacity_kw")
            st.slider("Osnovni limit mreže [kW]", 20.0, 500.0, step=5.0, key="base_grid_limit_kw")
            st.toggle("Aktiviraj grid događaj", key="grid_event_enabled")
            if st.session_state.grid_event_enabled:
                st.slider("Početak [h]", 0, 23, key="grid_event_start_hour")
                st.slider("Trajanje [h]", 0.5, 8.0, step=0.5, key="grid_event_duration_hours")
                st.slider("Redukcija limita [%]", 5.0, 70.0, step=5.0, key="grid_event_reduction_pct")

        with st.expander("DSX Flex kontroler", expanded=False):
            st.toggle("Pomeranje AI opterećenja", key="enable_workload_shifting")
            st.toggle("Ograničenje GPU snage", key="enable_power_capping")
            st.toggle("Raspoređivanje prema obnovljivim izvorima", key="renewable_aware")
            st.toggle("Reakcija na stanje mreže", key="grid_response")
            st.slider("Ciljana vršna snaga [%]", 50, 100, key="peak_shaving_target_pct")
            st.slider("Minimalno ograničenje snage [%]", 30, 100, key="min_power_cap_pct")

        with st.expander("Koeficijenti schedulera", expanded=False):
            st.slider("Alfa penalizacije performansi", 0.2, 3.0, step=0.1, key="performance_penalty_alpha")
            st.slider("Težina prioriteta (wp)", 0.0, 120.0, step=5.0, key="priority_weight")
            st.slider("Težina roka (wd)", 0.0, 150.0, step=5.0, key="deadline_weight")
            st.slider("Težina OIE (wr)", 0.0, 60.0, step=2.0, key="renewable_weight")
            st.slider("Težina cene (wc)", 0.0, 60.0, step=2.0, key="price_weight")
