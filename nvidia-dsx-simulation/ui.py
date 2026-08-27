from __future__ import annotations

import html
from pathlib import Path

import plotly.graph_objects as go
import streamlit as st


PALETTE = {
    "ink": "#18221d",
    "muted": "#4b5750",
    "border": "#b9c0ba",
    "surface": "#ffffff",
    "canvas": "#f2f3ef",
    "accent": "#2f6b2f",
    "accent_soft": "#edf4eb",
    "blue": "#315f86",
    "green": "#2f6b2f",
    "red": "#a33d35",
    "amber": "#8b641d",
    "gray": "#737b76",
}


def apply_theme() -> None:
    css = (Path(__file__).parent / "assets" / "styles.css").read_text(encoding="utf-8")
    st.html(f"<style>{css}</style>")


def html_block(content: str) -> None:
    """Render trusted layout markup without passing it through Markdown."""
    st.html(content)


def section(title: str, copy: str = "") -> None:
    html_block(
        f"""
        <div class="section-head">
            <div class="section-marker"></div>
            <div class="section-body">
                <div class="section-title">{html.escape(title)}</div>
                <div class="section-copy">{html.escape(copy)}</div>
            </div>
        </div>
        """,
    )


def topbar(title: str, subtitle: str, chips: list[str]) -> None:
    rendered = "".join(
        f'<span class="meta-chip"><span class="meta-chip-index">{index:02d}</span>{html.escape(item)}</span>'
        for index, item in enumerate(chips, 1)
    )
    html_block(
        f"""
        <div class="research-header">
            <div class="research-ribbon">
                <span class="research-code">DSX-FLEX</span>
                <span>SIMULACIONA RADNA POVRŠINA</span>
                <span>SNAGA · OPTEREĆENJE · MREŽA</span>
            </div>
            <div class="app-topbar">
                <div class="app-heading">
                    <div class="app-eyebrow">Eksperimentalni simulacioni model</div>
                    <div class="app-title">{html.escape(title)}</div>
                    <div class="app-subtitle">{html.escape(subtitle)}</div>
                </div>
                <div class="meta-strip">{rendered}</div>
            </div>
        </div>
        """,
    )


def kpi_cards(items: list[tuple[str, str, str, str]]) -> None:
    cells = []
    for index, (label, value, note, tone) in enumerate(items, 1):
        tone_class = tone if tone in {"good", "bad", "warn"} else ""
        cells.append(
            f"""
            <div class="measure-cell">
                <div class="measure-head">
                    <span class="measure-id">M{index:02d}</span>
                    <span class="measure-label">{html.escape(label)}</span>
                </div>
                <div class="measure-value">{html.escape(value)}</div>
                <div class="measure-note {tone_class}">{html.escape(note)}</div>
            </div>
            """
        )
    html_block(f'<div class="measure-strip">{"".join(cells)}</div>')


def status_panel(title: str, copy: str, rows: list[tuple[str, str]]) -> None:
    content = "".join(
        f'<div class="status-row"><div class="status-key">{html.escape(key)}</div><div class="status-value">{html.escape(value)}</div></div>'
        for key, value in rows
    )
    html_block(
        f"""
        <div class="data-panel">
            <div class="data-panel-head">
                <div>
                    <div class="data-panel-title">{html.escape(title)}</div>
                    <div class="data-panel-copy">{html.escape(copy)}</div>
                </div>
                <div class="data-panel-tag">TABELA</div>
            </div>
            <div class="status-list">{content}</div>
        </div>
        """,
    )


def notice(text: str, tone: str = "info") -> None:
    safe_tone = tone if tone in {"info", "warning", "success", "error"} else "info"
    html_block(
        f'<div class="notice {safe_tone}"><span class="notice-mark"></span><span>{html.escape(text)}</span></div>',
    )


def right_panel_anchor() -> None:
    html_block('<div class="right-panel-anchor"></div>')


def right_heading(title: str, copy: str = "") -> None:
    html_block(
        f"""
        <div class="right-heading">
            <div class="right-heading-code">KONTROLA</div>
            <div class="right-heading-title">{html.escape(title)}</div>
            <div class="right-heading-copy">{html.escape(copy)}</div>
        </div>
        """,
    )


def run_state(title: str, value: str, tone: str = "neutral") -> None:
    safe_tone = tone if tone in {"neutral", "good", "warn", "bad"} else "neutral"
    html_block(
        f'<div class="run-state"><span>{html.escape(title)}</span><strong class="{safe_tone}">{html.escape(value)}</strong></div>',
    )


def mini_metrics(items: list[tuple[str, str]]) -> None:
    cells = "".join(
        f'<div class="mini-metric"><span>S{index:02d} · {html.escape(label)}</span><strong>{html.escape(value)}</strong></div>'
        for index, (label, value) in enumerate(items, 1)
    )
    html_block(f'<div class="mini-metrics">{cells}</div>')


def run_summary_panel(summary: dict[str, float | int | str] | None) -> None:
    if not summary:
        return
    status_panel(
        "SIMULATION RUN",
        "Sažetak poslednjeg uspešnog izvršavanja diskretnog simulacionog modela.",
        [
            ("Horizont", f"{summary['horizon_hours']} h / {summary['horizon_days']} d"),
            ("Vremenski korak", f"{summary['step_minutes']} min"),
            ("Broj simulacionih koraka", str(summary["steps"])),
            ("Generisani AI poslovi", str(summary["generated_jobs"])),
            ("Izračunati režimi", str(summary["modes"])),
            ("Scheduler odluke", str(summary["scheduler_decisions"])),
            ("Vreme izvršavanja", f"{float(summary['execution_seconds']):.3f} s"),
            ("Status", str(summary["status"])),
        ],
    )


def style_figure(fig: go.Figure, height: int = 430, legend: bool = True) -> go.Figure:
    fig.update_layout(
        template="plotly_white",
        height=height,
        margin=dict(l=18, r=18, t=58, b=20),
        paper_bgcolor="#ffffff",
        plot_bgcolor="#ffffff",
        font=dict(family='Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', size=13, color="#425466"),
        title_font=dict(size=15, color="#102033", family='Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'),
        title_x=0.01,
        legend=dict(
            orientation="h",
            yanchor="bottom",
            y=1.02,
            xanchor="right",
            x=1,
            bgcolor="rgba(255,255,255,0)",
            font=dict(size=12, color="#425466"),
        ),
        showlegend=legend,
        hoverlabel=dict(bgcolor="#102033", font_color="#ffffff", bordercolor="#102033"),
    )
    fig.update_xaxes(
        showgrid=False,
        zeroline=False,
        showline=True,
        linewidth=1,
        linecolor="#d8e2ec",
        tickfont=dict(color="#64748b"),
        title_font=dict(color="#425466"),
    )
    fig.update_yaxes(
        gridcolor="#e8eef4",
        zeroline=False,
        showline=True,
        linewidth=1,
        linecolor="#d8e2ec",
        tickfont=dict(color="#64748b"),
        title_font=dict(color="#425466"),
    )
    return fig


PLOT_CONFIG = {
    "displaylogo": False,
    "responsive": True,
    "scrollZoom": False,
    "modeBarButtonsToRemove": ["lasso2d", "select2d"],
    "toImageButtonOptions": {"format": "png", "scale": 3},
}
