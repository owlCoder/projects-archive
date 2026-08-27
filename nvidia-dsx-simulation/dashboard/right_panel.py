from __future__ import annotations

import streamlit as st

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.profiles import generate_external_profiles, read_external_csv
from ui import mini_metrics, right_heading, right_panel_anchor, run_state
from .common import apply_config, hours, kw, money, pct, run_all_timed


def render_right_panel(
    current_config: SimulationConfig,
    active_config: SimulationConfig,
    results: dict[str, SimulationResult],
) -> None:
    full = results["Full Flex"]
    dirty = current_config != active_config
    right_panel_anchor()

    right_heading("Kontrola eksperimenta", "Izvor ulaznih vremenskih serija i pokretanje novog proračuna.")
    run_state("Parametri", "IZMENJENI" if dirty else "AKTIVNI", "warn" if dirty else "good")
    run_state("Horizont", f"{active_config.days} d / {active_config.step_minutes} min")
    run_state("GPU klaster", f"N = {active_config.num_gpus}")
    run_state("Nasumično seme", str(active_config.seed))

    st.selectbox("Ulazni profil", ["Generisani profili", "CSV"], key="data_source")
    uploaded = None
    if st.session_state.data_source == "CSV":
        uploaded = st.file_uploader(
            "CSV ulazni profil",
            type="csv",
            max_upload_size=8,
            key="profile_upload",
            help="Obavezno: price_eur_mwh, renewable_kw, grid_limit_kw. Opciono: timestamp, grid_event.",
        )
        st.caption("Obavezno: price_eur_mwh, renewable_kw, grid_limit_kw. Opciono: timestamp, grid_event.")

    run_clicked = st.button("Izvrši simulaciju", type="primary", width="stretch")
    if dirty:
        st.button("Poništi izmene parametara", width="stretch", on_click=apply_config, args=(active_config,))

    if run_clicked:
        try:
            if st.session_state.data_source == "CSV":
                if uploaded is None:
                    raise ValueError("Izabran je CSV izvor, ali fajl nije ucitan.")
                external = read_external_csv(uploaded.getvalue(), current_config)
            else:
                external = generate_external_profiles(current_config)
            with st.spinner("Izvršavanje simulacije"):
                results, run_summary = run_all_timed(current_config, external)
                st.session_state["results"] = results
                st.session_state["run_summary"] = run_summary
                st.session_state["last_config"] = current_config
                st.session_state["last_external"] = external
                st.session_state.pop("sensitivity", None)
                st.session_state["inspector_step"] = 0
            st.rerun()
        except ValueError as exc:
            st.error(str(exc))
        except Exception as exc:
            st.error("Simulacija nije mogla da se završi. Proveri ulazne parametre i pokušaj ponovo.")
            with st.expander("Detalji greške"):
                st.exception(exc)

    right_heading("Merni rezime", "Full Flex rezultat poslednjeg uspešno izvršenog eksperimenta.")
    mini_metrics(
        [
            ("Trošak", money(full.summary["cost_eur"])),
            ("Vršna snaga", kw(full.summary["peak_grid_kw"])),
            ("OIE", pct(full.summary["renewable_share_pct"])),
            ("Kašnjenje", hours(full.summary["avg_start_delay_h"])),
        ]
    )
    run_state("Završenost", f"{full.summary['completion_pct']:.1f}%", "good" if full.summary["completion_pct"] >= 99.9 else "warn")
    run_state("Usklađenost sa mrežom", f"{full.summary['grid_event_compliance_pct']:.1f}%", "good" if full.summary["grid_event_compliance_pct"] >= 99.9 else "bad")
    run_state("Ograničenje GPU snage, prosek", f"{full.summary['avg_power_cap_pct']:.1f}%")
