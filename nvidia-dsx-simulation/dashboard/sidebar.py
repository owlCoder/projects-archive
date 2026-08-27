from __future__ import annotations

import streamlit as st

from ui import html_block


NAVIGATION = ["Eksperiment", "Rezultati", "Metod"]


def render_navigation_tabs() -> str:
    """Top-level application navigation."""
    html_block('<div class="main-tabs-anchor"></div>')
    return st.radio(
        "Glavni prikaz",
        NAVIGATION,
        key="navigation",
        horizontal=True,
        label_visibility="collapsed",
    )


def render_sidebar() -> None:
    """Keep the sidebar as a quiet project identity rail; controls live on Eksperiment."""
    with st.sidebar:
        html_block(
            """
            <div class="side-brand">
                <div class="side-brand-mark">Simulaciona radna površina</div>
                <div class="side-brand-title">DSX Flex Lab</div>
                <div class="side-brand-subtitle">Eksperimentalni model fleksibilne potrošnje AI data centra</div>
            </div>
            """,
        )
        html_block('<div class="side-section">Tok rada</div>')
        st.markdown(
            "1. Izaberi eksperimentalni profil\n"
            "2. Podesi ulazne parametre\n"
            "3. Pregledaj ili učitaj ulazni skup\n"
            "4. Pokreni simulaciju\n"
            "5. Analiziraj rezultate",
        )
        st.divider()
        st.caption("Kontrole simulacije nalaze se u tabu Eksperiment. Desni kontrolni panel je uklonjen da radna površina ostane pregledna.")
