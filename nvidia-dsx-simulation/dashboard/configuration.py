from __future__ import annotations

import streamlit as st

from simulator.config import SimulationConfig
from simulator.profiles import ExternalProfiles
from ui import section, status_panel
from .common import config_table, kw, pct

def render_configuration(active_config: SimulationConfig, active_external: ExternalProfiles) -> None:
    section("Aktivna konfiguracija", "Vrednosti pripadaju poslednjoj pokrenutoj simulaciji. Nova podešavanja se menjaju u levom panelu i pokreću iz desnog panela.")
    left, right = st.columns([1.35, 1])
    with left:
        st.dataframe(config_table(active_config), width="stretch", hide_index=True, height=700)
    with right:
        status_panel(
            "Opterećenje",
            "Osnovni parametri generisanja AI poslova.",
            [
                ("Poslova dnevno", str(active_config.jobs_per_day)),
                ("GPU po poslu", str(active_config.avg_gpus_per_job)),
                ("Prosečno trajanje", f"{active_config.avg_duration_hours:.2f} h"),
                ("Fleksibilni poslovi", pct(active_config.flexible_share * 100)),
                ("Visok prioritet", pct(active_config.high_priority_share * 100)),
            ],
        )
        st.write("")
        status_panel(
            "Bodovanje raspoređivača",
            "Težine heurističkog rangiranja poslova.",
            [
                ("Prioritet", f"{active_config.priority_weight:.0f}"),
                ("Rok", f"{active_config.deadline_weight:.0f}"),
                ("Obnovljivi izvori", f"{active_config.renewable_weight:.0f}"),
                ("Cena energije", f"{active_config.price_weight:.0f}"),
                ("Performance alpha", f"{active_config.performance_penalty_alpha:.2f}"),
            ],
        )
        st.write("")
        profile = active_external.frame
        status_panel(
            "Ulazni profil",
            "Opseg energetskih vrednosti u aktivnoj simulaciji.",
            [
                ("Cena min / max", f"{profile['price_eur_mwh'].min():.0f} / {profile['price_eur_mwh'].max():.0f} EUR/MWh"),
                ("OIE maksimum", kw(profile["renewable_kw"].max())),
                ("Limit min / max", f"{profile['grid_limit_kw'].min():.0f} / {profile['grid_limit_kw'].max():.0f} kW"),
                ("Intervali grid događaja", str(int(profile["grid_event"].sum()))),
            ],
        )
