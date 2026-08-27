from __future__ import annotations

import streamlit as st

from ui import html_block


def render_navigation_tabs() -> str:
    """Render workflow context without introducing a second control surface."""
    current = st.session_state.get("navigation", "Eksperiment")
    experiment_state = "active" if current == "Eksperiment" else "complete"
    results_state = "active" if current == "Rezultati" else "pending"
    html_block(
        f"""
        <nav class="workflow-nav" aria-label="Tok eksperimenta">
            <div class="workflow-brand">DSX-FLEX / RESEARCH TOOL</div>
            <div class="workflow-steps">
                <span class="workflow-step {experiment_state}"><b>01</b> Eksperiment</span>
                <span class="workflow-divider">→</span>
                <span class="workflow-step {results_state}"><b>02</b> Rezultati</span>
            </div>
            <div class="workflow-state">{current.upper()}</div>
        </nav>
        """,
    )
    return current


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
