from __future__ import annotations

import streamlit as st

from ui import html_block


def render_navigation_tabs() -> str:
    """Render a compact status navbar; page changes happen through the workflow."""
    current = st.session_state.get("navigation", "Eksperiment")
    status = "REZULTATI EKSPERIMENTA" if current == "Rezultati" else "NOVI EKSPERIMENT"
    html_block(
        f'''
        <div class="app-nav">
            <div class="app-nav-brand"><span class="app-nav-dot"></span><span>DSX Flex Lab</span></div>
            <div class="app-nav-context">AI DATA CENTER · FLEXIBLE ENERGY CONTROL</div>
            <div class="app-nav-status">{status}</div>
        </div>
        ''',
    )
    return current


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
