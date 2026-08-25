from __future__ import annotations

import html
from pathlib import Path

import plotly.graph_objects as go
import streamlit as st


PALETTE = {
    "ink": "#0f172a",
    "muted": "#475569",
    "border": "#cbd5e1",
    "surface": "#ffffff",
    "canvas": "#f5f7fb",
    "accent": "#326b18",
    "accent_soft": "#f2f8ee",
    "blue": "#2563eb",
    "green": "#2f7a19",
    "red": "#b42318",
    "amber": "#9a6700",
    "gray": "#64748b",
}


def apply_theme() -> None:
    css = (Path(__file__).parent / "assets" / "styles.css").read_text(encoding="utf-8")
    st.markdown(f"<style>{css}</style>", unsafe_allow_html=True)


def section(title: str, copy: str = "") -> None:
    st.markdown(
        f'<div class="section-head"><div class="section-title">{html.escape(title)}</div><div class="section-copy">{html.escape(copy)}</div></div>',
        unsafe_allow_html=True,
    )


def topbar(title: str, subtitle: str, chips: list[str]) -> None:
    rendered = "".join(f'<span class="meta-chip">{html.escape(item)}</span>' for item in chips)
    st.markdown(
        f"""
        <div class="app-topbar">
            <div class="app-heading">
                <div class="app-eyebrow">NVIDIA DSX FLEX · SIMULATION</div>
                <div class="app-title">{html.escape(title)}</div>
                <div class="app-subtitle">{html.escape(subtitle)}</div>
            </div>
            <div class="meta-strip">{rendered}</div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def kpi_cards(items: list[tuple[str, str, str, str]]) -> None:
    cards = []
    for label, value, note, tone in items:
        tone_class = tone if tone in {"good", "bad", "warn"} else ""
        cards.append(
            f"""
            <div class="kpi-card">
                <div class="kpi-label">{html.escape(label)}</div>
                <div class="kpi-value">{html.escape(value)}</div>
                <div class="kpi-note {tone_class}">{html.escape(note)}</div>
            </div>
            """
        )
    st.markdown(f'<div class="kpi-grid">{"".join(cards)}</div>', unsafe_allow_html=True)


def status_panel(title: str, copy: str, rows: list[tuple[str, str]]) -> None:
    content = "".join(
        f'<div class="status-row"><div class="status-key">{html.escape(key)}</div><div class="status-value">{html.escape(value)}</div></div>'
        for key, value in rows
    )
    st.markdown(
        f"""
        <div class="panel">
            <div class="panel-title">{html.escape(title)}</div>
            <div class="panel-copy">{html.escape(copy)}</div>
            <div class="status-list">{content}</div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def notice(text: str, tone: str = "info") -> None:
    safe_tone = tone if tone in {"info", "warning", "success", "error"} else "info"
    st.markdown(f'<div class="notice {safe_tone}">{html.escape(text)}</div>', unsafe_allow_html=True)


def right_panel_anchor() -> None:
    st.markdown('<div class="right-panel-anchor"></div>', unsafe_allow_html=True)


def right_heading(title: str, copy: str = "") -> None:
    st.markdown(
        f'<div class="right-heading"><div class="right-heading-title">{html.escape(title)}</div><div class="right-heading-copy">{html.escape(copy)}</div></div>',
        unsafe_allow_html=True,
    )


def run_state(title: str, value: str, tone: str = "neutral") -> None:
    safe_tone = tone if tone in {"neutral", "good", "warn", "bad"} else "neutral"
    st.markdown(
        f'<div class="run-state"><span>{html.escape(title)}</span><strong class="{safe_tone}">{html.escape(value)}</strong></div>',
        unsafe_allow_html=True,
    )


def mini_metrics(items: list[tuple[str, str]]) -> None:
    cells = "".join(
        f'<div class="mini-metric"><span>{html.escape(label)}</span><strong>{html.escape(value)}</strong></div>'
        for label, value in items
    )
    st.markdown(f'<div class="mini-metrics">{cells}</div>', unsafe_allow_html=True)


def style_figure(fig: go.Figure, height: int = 430, legend: bool = True) -> go.Figure:
    fig.update_layout(
        template="plotly_white",
        height=height,
        margin=dict(l=12, r=12, t=56, b=14),
        paper_bgcolor="#ffffff",
        plot_bgcolor="#ffffff",
        font=dict(family='Inter, "Segoe UI", sans-serif', size=13, color="#334155"),
        title_font=dict(size=15, color="#0f172a"),
        legend=dict(
            orientation="h",
            yanchor="bottom",
            y=1.02,
            xanchor="right",
            x=1,
            bgcolor="rgba(255,255,255,0)",
            font=dict(size=12, color="#334155"),
        ),
        showlegend=legend,
        hoverlabel=dict(bgcolor="#0f172a", font_color="#ffffff", bordercolor="#0f172a"),
    )
    fig.update_xaxes(showgrid=False, zeroline=False, linecolor="#cbd5e1", tickfont=dict(color="#475569"))
    fig.update_yaxes(gridcolor="#e7ebf0", zeroline=False, linecolor="#cbd5e1", tickfont=dict(color="#475569"))
    return fig


PLOT_CONFIG = {
    "displaylogo": False,
    "responsive": True,
    "scrollZoom": False,
    "modeBarButtonsToRemove": ["lasso2d", "select2d"],
    "toImageButtonOptions": {"format": "png", "scale": 2},
}
