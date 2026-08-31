from __future__ import annotations

import streamlit as st

from ui import html_block


def render_sidebar() -> None:
    """Optional compact project information for deployments that enable the sidebar."""
    with st.sidebar:
        html_block(
            """
            <div class="side-brand">
                <div class="side-brand-mark">SIMULACIONI MODEL</div>
                <div class="side-brand-title">DSX-Flex</div>
                <div class="side-brand-subtitle">Akademska analiza fleksibilne potrošnje GPU data centra.</div>
            </div>
            """,
        )
        st.markdown(
            "1. Definiši scenario i ulaze\n"
            "2. Podesi konfiguraciju modela\n"
            "3. Izvrši tri kontrolna režima\n"
            "4. Analiziraj i izvezi rezultate"
        )
