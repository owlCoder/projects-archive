from __future__ import annotations

import streamlit as st

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.io import result_json
from simulator.profiles import csv_template, generate_external_profiles, read_external_csv
from ui import mini_metrics, right_heading, right_panel_anchor, run_state
from .common import apply_config, hours, kw, money, pct, run_all


def render_right_panel(
    current_config: SimulationConfig,
    active_config: SimulationConfig,
    results: dict[str, SimulationResult],
) -> None:
    full = results["Full Flex"]
    dirty = current_config != active_config
    right_panel_anchor()

    right_heading("Kontrola eksperimenta", "Izvor ulaznih vremenskih serija i pokretanje novog proracuna.")
    run_state("Parametri", "IZMENJENI" if dirty else "AKTIVNI", "warn" if dirty else "good")
    run_state("Horizont", f"{active_config.days} d / {active_config.step_minutes} min")
    run_state("GPU klaster", f"N = {active_config.num_gpus}")
    run_state("Random seed", str(active_config.seed))

    st.selectbox("Ulazni profil", ["Generisani profili", "CSV"], key="data_source")
    uploaded = None
    if st.session_state.data_source == "CSV":
        uploaded = st.file_uploader(
            "Vremenski niz",
            type="csv",
            max_upload_size=8,
            key="profile_upload",
            help="Kolone: timestamp, price_eur_mwh, renewable_kw, grid_limit_kw, grid_event",
        )
    st.download_button("CSV sablon", csv_template(current_config), "dsx_flex_profile.csv", "text/csv", width="stretch")

    run_clicked = st.button("Izvrsi simulaciju", type="primary", width="stretch")
    if dirty:
        st.button("Ponisti izmene parametara", width="stretch", on_click=apply_config, args=(active_config,))

    if run_clicked:
        try:
            if st.session_state.data_source == "CSV":
                if uploaded is None:
                    raise ValueError("Izabran je CSV izvor, ali fajl nije ucitan.")
                external = read_external_csv(uploaded.getvalue(), current_config)
            else:
                external = generate_external_profiles(current_config)
            with st.spinner("Izvrsavanje simulacije"):
                st.session_state["results"] = run_all(current_config, external)
                st.session_state["last_config"] = current_config
                st.session_state["last_external"] = external
                st.session_state.pop("sensitivity", None)
            st.rerun()
        except ValueError as exc:
            st.error(str(exc))
        except Exception:
            st.error("Simulacija nije mogla da se zavrsi. Proveri ulazne parametre i pokusaj ponovo.")

    right_heading("Merni rezime", "Full Flex rezultat poslednjeg uspesno izvrsenog eksperimenta.")
    mini_metrics(
        [
            ("Trosak", money(full.summary["cost_eur"])),
            ("Peak", kw(full.summary["peak_grid_kw"])),
            ("OIE", pct(full.summary["renewable_share_pct"])),
            ("Delay", hours(full.summary["avg_start_delay_h"])),
        ]
    )
    run_state("Zavrsenost", f"{full.summary['completion_pct']:.1f}%", "good" if full.summary["completion_pct"] >= 99.9 else "warn")
    run_state("Grid compliance", f"{full.summary['grid_event_compliance_pct']:.1f}%", "good" if full.summary["grid_event_compliance_pct"] >= 99.9 else "bad")
    run_state("Power cap, prosek", f"{full.summary['avg_power_cap_pct']:.1f}%")

    right_heading("Podaci eksperimenta", "Izvoz rezultata za dalju obradu, tabelarni prikaz ili prilog radu.")
    st.download_button("Full Flex / JSON", result_json(full), "full_flex_result.json", "application/json", width="stretch")
    st.download_button("Time series / CSV", full.timeseries.to_csv(index=False).encode("utf-8"), "full_flex_timeseries.csv", "text/csv", width="stretch")