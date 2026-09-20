from __future__ import annotations

from pathlib import Path

import streamlit as st

from simulator.config import SimulationConfig
from simulator.profiles import (
    PUBLIC_PROFILE_LABEL,
    ExternalProfiles,
    csv_template,
    generate_external_profiles,
    generate_public_external_profiles,
    read_external_csv,
)
from ui import method_note, notice, parameter_grid, section
from .common import apply_scenario, config_fingerprint, make_config, run_all_timed


SCENARIO_INFO = {
    "Balansiran": "Referentni uslovi sa vremenskom tarifom, solarnim profilom i umerenim opterećenjem.",
    "Grid događaj": "Interval sniženog mrežnog limita za procenu odziva upravljačke politike.",
    "Visoka cena": "Sintetički tržišni profil sa izraženim intervalima visoke cene električne energije.",
    "Visoki obnovljivi izvori": "Povećan raspoloživi kapacitet obnovljivih izvora za procenu vremenskog pomeranja poslova.",
}


@st.dialog("Pregled ulaznog skupa")
def _show_input_preview(frame, source: str) -> None:
    st.caption(
        f"Izvor: {source} · prikazano {min(len(frame), 120)} od {len(frame)} redova."
    )
    st.dataframe(frame.head(120), width="stretch", hide_index=True, height=430)


def _load_external(config: SimulationConfig) -> ExternalProfiles:
    source = st.session_state.get("data_source", PUBLIC_PROFILE_LABEL)
    if source == PUBLIC_PROFILE_LABEL:
        return generate_public_external_profiles(config)
    if source == "Referentni CSV":
        path = Path(__file__).parents[1] / "data" / "example_timeseries_7d.csv"
        return read_external_csv(path.read_bytes(), config)
    if source == "Moj CSV":
        uploaded = st.session_state.get("profile_upload")
        if uploaded is None:
            raise ValueError("Izabran je sopstveni CSV, ali fajl nije učitan.")
        return read_external_csv(uploaded.getvalue(), config)
    return generate_external_profiles(config)


def _scenario_selector() -> None:
    section(
        "Ispitivani scenario",
        "Odaberite početnu konfiguraciju eksperimenta.",
    )
    selected = st.radio(
        "Izbor scenarija",
        list(SCENARIO_INFO),
        key="scenario_choice",
        horizontal=True,
        label_visibility="collapsed",
    )
    previous = st.session_state.get("scenario_profile", selected)
    if selected != previous:
        apply_scenario(selected)
        st.session_state["scenario_profile"] = selected
        st.rerun()
    notice(SCENARIO_INFO[selected], "info")


def _data_source_controls(current_config: SimulationConfig) -> None:
    section(
        "Ulazni energetski profil",
        "Javni istorijski ili kontrolisani vremenski nizovi cene, OIE snage i mrežnog limita.",
    )
    st.radio(
        "Izvor podataka",
        [PUBLIC_PROFILE_LABEL, "Generisani profil", "Referentni CSV", "Moj CSV"],
        key="data_source",
        horizontal=True,
    )

    if st.session_state.data_source == PUBLIC_PROFILE_LABEL:
        notice(
            "ENTSO-E javni profil: Austrija, 1–14. jun 2025. Proizvodnja je na 15 minuta, "
            "a day-ahead cena je po tržišnom satu i ponovljena na četiri 15-minutna koraka. "
            "OIE je skaliran na kapacitet simulacije, "
            "a mrežni limit je parametar data-centra.",
            "info",
        )
        if current_config.days > 14:
            notice("Javni profil pokriva najviše 14 dana. Za duži horizont koristi generisani ili sopstveni profil.", "warning")
        st.caption("Izvor: data/public_profile_at_2025-06-01_14d.csv · originalni podaci ENTSO-E Transparency")
    elif st.session_state.data_source == "Moj CSV":
        st.file_uploader(
            "CSV datoteka sa kolonama price_eur_mwh, renewable_kw i grid_limit_kw",
            type="csv",
            key="profile_upload",
            help="Opcione kolone: timestamp i grid_event.",
        )
    elif st.session_state.data_source == "Referentni CSV":
        if current_config.step_minutes != 15 or current_config.days > 7:
            notice(
                "Referentni CSV je uzorkovan na 15 minuta i pokriva 7 dana. Za druge postavke koristi generisani ili sopstveni profil.",
                "warning",
            )

    source_col, preview_col = st.columns([1, 1])
    with source_col:
        if st.session_state.data_source == "Generisani profil":
            st.download_button(
                "Preuzmi generisani profil",
                csv_template(current_config),
                "generated_profile.csv",
                "text/csv",
                width="stretch",
            )
        elif st.session_state.data_source == PUBLIC_PROFILE_LABEL:
            st.caption("Javni profil: Austrija / ENTSO-E / 1–14. jun 2025")
        elif st.session_state.data_source == "Referentni CSV":
            st.caption("Datoteka: data/example_timeseries_7d.csv")
        else:
            st.caption("Broj redova mora biti najmanje jednak broju koraka simulacije.")
    with preview_col:
        if st.button("Prikaži ulazni skup", width="stretch"):
            try:
                external = _load_external(current_config)
                _show_input_preview(external.frame, st.session_state.data_source)
            except ValueError as exc:
                st.error(str(exc))


def _advanced_controls() -> None:
    with st.expander("Napredni parametri modela i upravljača", expanded=False):
        a, b, c = st.columns(3)
        with a:
            st.markdown("**Radno opterećenje i hardver**")
            st.number_input("GPU snaga u stanju mirovanja [kW]", 0.01, 0.50, step=0.01, key="gpu_idle_power_kw")
            st.slider("Poslovi visokog prioriteta [%]", 0, 80, step=5, key="high_priority_share_pct")
            st.number_input("Početno stanje generatora", 0, 1_000_000, step=1, key="seed")
        with b:
            st.markdown("**Mrežni uslovi**")
            st.slider("Početak događaja [h]", 0, 23, key="grid_event_start_hour")
            st.slider("Trajanje događaja [h]", 0.5, 12.0, step=0.5, key="grid_event_duration_hours")
            st.slider("Smanjenje mrežnog limita [%]", 0.0, 80.0, step=5.0, key="grid_event_reduction_pct")
            st.number_input("Prag visoke cene [EUR/MWh]", 10.0, 500.0, step=5.0, key="high_price_threshold_eur_mwh")
        with c:
            st.markdown("**Upravljačka politika**")
            st.toggle("Vremensko pomeranje poslova", key="enable_workload_shifting")
            st.toggle("Ograničavanje GPU snage", key="enable_power_capping")
            st.toggle("Raspoređivanje prema OIE", key="renewable_aware")
            st.toggle("Odziv na mrežna ograničenja", key="grid_response")
            st.slider("Cilj smanjenja vršne snage [%]", 50, 100, key="peak_shaving_target_pct")
            st.slider("Minimalno ograničenje snage [%]", 30, 100, key="min_power_cap_pct")

        st.markdown("**Težine funkcije raspoređivanja**")
        w1, w2, w3, w4, w5 = st.columns(5)
        with w1:
            st.number_input("Prioritet", 0.0, 200.0, step=5.0, key="priority_weight")
        with w2:
            st.number_input("Rok", 0.0, 200.0, step=5.0, key="deadline_weight")
        with w3:
            st.number_input("OIE", 0.0, 200.0, step=5.0, key="renewable_weight")
        with w4:
            st.number_input("Cena", 0.0, 200.0, step=5.0, key="price_weight")
        with w5:
            st.number_input(
                "Koeficijent penalizacije α",
                0.0,
                5.0,
                step=0.1,
                key="performance_penalty_alpha",
            )


def render_experiment(current_config: SimulationConfig, active_config: SimulationConfig | None) -> None:
    section(
        "Postavka eksperimenta",
        "",
    )
    parameter_grid(
        [
            ("Upravljački režimi", "3"),
            ("Ponovljivost", f"početno stanje = {current_config.seed}"),
            ("Vremenski korak", f"{current_config.step_minutes} min"),
            ("Konfiguracioni ID", config_fingerprint(current_config)),
        ],
        title="Protokol poređenja",
    )
    method_note(
        "Kontrolisano poređenje",
        "Sva tri režima koriste isti skup poslova i isti energetski profil. Razlike u rezultatima posledica su upravljačke politike, a ne promena slučajnih ulaza.",
    )

    _scenario_selector()
    _data_source_controls(current_config)

    section(
        "Parametri modela",
        "",
    )
    with st.form("experiment_form", clear_on_submit=False):
        a, b, c = st.columns(3)
        with a:
            st.subheader("Vremenski horizont i klaster")
            st.slider("Trajanje simulacije [d]", 1, 14, key="days")
            st.select_slider("Vremenski korak [min]", options=[5, 10, 15, 30, 60], key="step_minutes")
            st.slider("Broj GPU uređaja", 32, 512, step=32, key="num_gpus")
            st.number_input("Maksimalna GPU snaga [kW]", 0.25, 1.20, step=0.05, key="gpu_max_power_kw")
            st.number_input("PUE", 1.0, 1.8, step=0.05, key="pue")
        with b:
            st.subheader("Model radnog opterećenja")
            st.slider("Poslova dnevno", 5, 100, key="jobs_per_day")
            st.slider("Prosečan broj GPU po poslu", 1, 48, key="avg_gpus_per_job")
            st.slider("Prosečno trajanje posla [h]", 0.5, 6.0, step=0.25, key="avg_duration_hours")
            st.slider("Fleksibilni poslovi [%]", 0, 80, step=5, key="flexible_share_pct")
            st.slider("Maksimalno odlaganje [h]", 0.0, 12.0, step=0.5, key="max_delay_hours")
        with c:
            st.subheader("Energetski uslovi")
            st.selectbox(
                "Profil cene",
                ["Time-of-use", "Synthetic market", "Constant"],
                format_func={
                    "Time-of-use": "Vremenska tarifa",
                    "Synthetic market": "Sintetičko tržište",
                    "Constant": "Konstantna cena",
                }.get,
                key="price_profile",
            )
            st.number_input("Konstantna cena [EUR/MWh]", 0.0, 500.0, step=5.0, key="constant_price_eur_mwh")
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
            st.slider("Kapacitet OIE [kW]", 0.0, 200.0, step=5.0, key="renewable_capacity_kw")
            st.slider("Osnovni limit mreže [kW]", 40.0, 350.0, step=5.0, key="base_grid_limit_kw")
            st.toggle("Aktivan mrežni događaj", key="grid_event_enabled")

        _advanced_controls()
        st.divider()
        submitted = st.form_submit_button("Pokreni simulaciju", type="primary", width="stretch")

    if submitted:
        try:
            config = make_config()
            config.validate()
            external = _load_external(config)
            with st.spinner("Izvršavanje tri upravljačka režima nad identičnim ulazima..."):
                results, run_summary = run_all_timed(config, external)
            st.session_state["results"] = results
            st.session_state["run_summary"] = run_summary
            st.session_state["last_config"] = config
            st.session_state["last_external"] = external
            st.session_state["run_metadata"] = {
                "scenario": st.session_state.get("scenario_choice", "Balansiran"),
                "data_source": st.session_state.get("data_source", PUBLIC_PROFILE_LABEL),
                "config_id": config_fingerprint(config),
                "seed": config.seed,
            }
            st.session_state["redirect_to_results"] = True
            st.rerun()
        except ValueError as exc:
            st.error(str(exc))
        except Exception as exc:
            st.error("Simulacija nije završena. Proverite parametre i format ulazne datoteke.")
            with st.expander("Tehnički detalji"):
                st.exception(exc)

    if active_config is not None and current_config != active_config:
        notice(
            "Trenutni parametri razlikuju se od konfiguracije poslednjeg izvršavanja. Rezultati ostaju vezani za prethodnu konfiguraciju dok se simulacija ponovo ne pokrene.",
            "warning",
        )
