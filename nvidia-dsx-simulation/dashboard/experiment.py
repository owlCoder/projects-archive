from __future__ import annotations

from pathlib import Path

import streamlit as st

from simulator.config import SimulationConfig
from simulator.profiles import ExternalProfiles, csv_template, generate_external_profiles, read_external_csv
from simulator.scenarios import SCENARIOS
from ui import notice, section
from .common import apply_scenario, make_config, run_all_timed


SCENARIO_INFO = {
    "Balansiran": "Referentni scenario sa tipičnom cenom, solarnim profilom i umerenim AI workload-om.",
    "Grid događaj": "Mrežni operator privremeno smanjuje dozvoljenu snagu; Full Flex mora da reaguje.",
    "Visoka cena": "Sintetički tržišni profil sa periodima visoke cene električne energije.",
    "Visoki obnovljivi izvori": "Veći solarni i vetro kapacitet stvaraju više prilika za pomeranje poslova.",
}


@st.dialog("Pregled ulaznog skupa")
def _show_input_preview(frame, source: str) -> None:
    st.caption(f"Izvor: {source} · prikazano je prvih {min(len(frame), 120)} redova od ukupno {len(frame)}.")
    st.dataframe(frame.head(120), width="stretch", hide_index=True, height=430)


def _load_external(config: SimulationConfig) -> ExternalProfiles:
    source = st.session_state.get("data_source", "Generisani profil")
    if source == "Referentni CSV":
        path = Path(__file__).parents[1] / "data" / "example_timeseries_7d.csv"
        return read_external_csv(path.read_bytes(), config)
    if source == "Moj CSV":
        uploaded = st.session_state.get("profile_upload")
        if uploaded is None:
            raise ValueError("Izabran je moj CSV, ali fajl još nije učitan.")
        return read_external_csv(uploaded.getvalue(), config)
    return generate_external_profiles(config)


def _scenario_tabs() -> None:
    section("Eksperimentalni profil", "Izaberi početne uslove; profil automatski podešava relevantne parametre modela.")
    selected = st.session_state.get("scenario_choice", "Balansiran")
    tabs = st.tabs(list(SCENARIO_INFO))
    for tab, name in zip(tabs, SCENARIO_INFO):
        with tab:
            st.markdown(f"**{name}**")
            st.caption(SCENARIO_INFO[name])
            if name == selected:
                st.success("Profil je aktivan.")
            if st.button("Primeni ovaj profil", key=f"apply_profile_{name}", type="primary" if name == selected else "secondary"):
                apply_scenario(name)
                st.session_state["scenario_choice"] = name
                st.rerun()


def render_experiment(current_config: SimulationConfig, active_config: SimulationConfig | None) -> None:
    section("Novi eksperiment", "Podesi model, izaberi realističan ulazni profil i pokreni sva tri režima nad istim workload-om.")
    _scenario_tabs()

    section("Parametri eksperimenta", "Najvažniji parametri su dostupni odmah; napredne vrednosti ostaju kompaktne u tri grupe.")
    with st.form("experiment_form", clear_on_submit=False):
        a, b, c = st.columns(3)
        with a:
            st.subheader("Horizont i klaster")
            st.slider("Trajanje [d]", 1, 7, key="days")
            st.slider("Broj GPU uređaja", 32, 512, step=32, key="num_gpus")
            st.number_input("Maksimalna snaga GPU [kW]", 0.25, 1.20, step=0.05, key="gpu_max_power_kw")
            st.number_input("PUE data centra", 1.0, 1.8, step=0.05, key="pue")
        with b:
            st.subheader("AI workload")
            st.slider("Poslova dnevno", 5, 100, key="jobs_per_day")
            st.slider("GPU po poslu, prosek", 1, 48, key="avg_gpus_per_job")
            st.slider("Trajanje posla, prosek [h]", 0.5, 6.0, step=0.25, key="avg_duration_hours")
            st.slider("Fleksibilni poslovi [%]", 0, 80, step=10, key="flexible_share_pct")
            st.slider("Maksimalno odlaganje [h]", 0.0, 12.0, step=1.0, key="max_delay_hours")
        with c:
            st.subheader("Energetski uslovi")
            st.selectbox(
                "Profil cene",
                ["Time-of-use", "Synthetic market", "Constant"],
                format_func={"Time-of-use": "Vremenska tarifa", "Synthetic market": "Sintetičko tržište", "Constant": "Konstantna cena"}.get,
                key="price_profile",
            )
            if st.session_state.price_profile == "Constant":
                st.number_input("Cena [EUR/MWh]", 20.0, 250.0, step=5.0, key="constant_price_eur_mwh")
            st.selectbox(
                "Obnovljivi izvor",
                ["None", "Solar", "Wind", "Solar + Wind"],
                format_func={"None": "Bez izvora", "Solar": "Sunce", "Wind": "Vetar", "Solar + Wind": "Sunce + vetar"}.get,
                key="renewable_source",
            )
            st.slider("Kapacitet OIE [kW]", 0.0, 150.0, step=5.0, key="renewable_capacity_kw")
            st.slider("Limit mreže [kW]", 40.0, 300.0, step=5.0, key="base_grid_limit_kw")
            st.toggle("Uključi grid događaj", key="grid_event_enabled")

        st.divider()
        submitted = st.form_submit_button("Pokreni simulaciju", type="primary", width="stretch")

    if submitted:
        try:
            config = make_config()
            config.validate()
            external = _load_external(config)
            with st.spinner("Izvršavanje Baseline, Workload Flex i Full Flex režima..."):
                results, run_summary = run_all_timed(config, external)
            st.session_state["results"] = results
            st.session_state["run_summary"] = run_summary
            st.session_state["last_config"] = config
            st.session_state["last_external"] = external
            # Navigation is a widget and must be changed before it is rendered
            # on the next rerun; initialize_state consumes this redirect flag.
            st.session_state["redirect_to_results"] = True
            st.rerun()
        except ValueError as exc:
            st.error(str(exc))
        except Exception as exc:
            st.error("Simulacija nije mogla da se završi. Proveri ulazne parametre i CSV format.")
            with st.expander("Detalji greške"):
                st.exception(exc)

    section("Ulazni skup podataka", "Koristi generisani profil, ugrađeni referentni CSV ili učitaj sopstvenu vremensku seriju.")
    st.radio("Izvor podataka", ["Generisani profil", "Referentni CSV", "Moj CSV"], key="data_source", horizontal=True)
    if st.session_state.data_source == "Moj CSV":
        st.file_uploader(
            "CSV sa kolonama price_eur_mwh, renewable_kw i grid_limit_kw",
            type="csv",
            key="profile_upload",
            help="Opcione kolone su timestamp i grid_event.",
        )
    source_col, preview_col = st.columns([1, 1])
    with source_col:
        if st.session_state.data_source == "Generisani profil":
            st.download_button("Preuzmi generisani CSV", csv_template(current_config), "generated_profile.csv", "text/csv", width="stretch")
        elif st.session_state.data_source == "Referentni CSV":
            st.caption("Ugrađeni primer: data/example_timeseries_7d.csv")
        else:
            st.caption("CSV mora imati najmanje onoliko redova koliko ima koraka simulacije.")
    with preview_col:
        if st.button("Pregledaj tabelu ulaza", width="stretch"):
            try:
                external = _load_external(current_config)
                _show_input_preview(external.frame, st.session_state.data_source)
            except ValueError as exc:
                st.error(str(exc))

    if active_config is not None and current_config != active_config:
        notice("Parametri su izmenjeni nakon poslednjeg eksperimenta. Pokreni simulaciju da bi rezultati odgovarali novim vrednostima.", "warning")
