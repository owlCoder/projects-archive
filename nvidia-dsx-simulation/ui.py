from __future__ import annotations

import html
from pathlib import Path

import plotly.graph_objects as go
import streamlit as st


PALETTE = {
    "ink": "#17211b",
    "muted": "#5b665f",
    "border": "#d7ddd9",
    "surface": "#ffffff",
    "canvas": "#f6f7f5",
    "accent": "#2f6b4f",
    "accent_soft": "#edf5f0",
    "blue": "#3b6280",
    "green": "#2f6b4f",
    "red": "#a2473f",
    "amber": "#8a6725",
    "gray": "#737b76",
}


def apply_theme() -> None:
    """Load the application stylesheet from the repository."""
    css_path = Path(__file__).parent / "assets" / "styles.css"
    st.html(f"<style>{css_path.read_text(encoding='utf-8')}</style>")


def html_block(content: str) -> None:
    """Render trusted layout markup without Markdown transformations."""
    st.html(content)


def section(title: str, copy: str = "") -> None:
    html_block(
        f"""
        <div class="section-head">
            <div class="section-rule"></div>
            <div>
                <div class="section-title">{html.escape(title)}</div>
                <div class="section-copy">{html.escape(copy)}</div>
            </div>
        </div>
        """,
    )


def topbar(title: str, subtitle: str, chips: list[str]) -> None:
    metadata = "".join(
        f'<div class="metadata-item"><span>{index:02d}</span>{html.escape(item)}</div>'
        for index, item in enumerate(chips, 1)
    )
    html_block(
        f"""
        <header class="research-header">
            <div class="research-kicker">SIMULACIONI MODEL · AKADEMSKA ANALIZA</div>
            <div class="research-header-grid">
                <div>
                    <h1>{html.escape(title)}</h1>
                    <p>{html.escape(subtitle)}</p>
                </div>
                <div class="metadata-grid">{metadata}</div>
            </div>
        </header>
        """,
    )


def parameter_grid(items: list[tuple[str, str]], title: str | None = None) -> None:
    heading = f'<div class="parameter-grid-title">{html.escape(title)}</div>' if title else ""
    cells = "".join(
        f"""
        <div class="parameter-cell">
            <span>{html.escape(label)}</span>
            <strong>{html.escape(value)}</strong>
        </div>
        """
        for label, value in items
    )
    html_block(f'<div class="parameter-grid-wrap">{heading}<div class="parameter-grid">{cells}</div></div>')


def kpi_cards(items: list[tuple[str, str, str, str]]) -> None:
    cells: list[str] = []
    for index, (label, value, note, tone) in enumerate(items, 1):
        tone_class = tone if tone in {"good", "bad", "warn"} else "neutral"
        cells.append(
            f"""
            <div class="metric-card">
                <div class="metric-card-head"><span>M{index:02d}</span><span>{html.escape(label)}</span></div>
                <div class="metric-value">{html.escape(value)}</div>
                <div class="metric-note {tone_class}">{html.escape(note)}</div>
            </div>
            """
        )
    html_block(f'<div class="metric-grid">{"".join(cells)}</div>')


def status_panel(title: str, copy: str, rows: list[tuple[str, str]]) -> None:
    content = "".join(
        f'<div class="status-row"><span>{html.escape(key)}</span><strong>{html.escape(value)}</strong></div>'
        for key, value in rows
    )
    html_block(
        f"""
        <section class="status-panel">
            <div class="status-panel-head">
                <div>
                    <div class="status-panel-title">{html.escape(title)}</div>
                    <div class="status-panel-copy">{html.escape(copy)}</div>
                </div>
                <div class="status-panel-label">ZAPIS</div>
            </div>
            <div class="status-list">{content}</div>
        </section>
        """,
    )


def notice(text: str, tone: str = "info") -> None:
    safe_tone = tone if tone in {"info", "warning", "success", "error"} else "info"
    html_block(
        f'<div class="notice {safe_tone}"><span class="notice-mark"></span><span>{html.escape(text)}</span></div>',
    )


def method_note(title: str, text: str) -> None:
    html_block(
        f"""
        <aside class="method-note">
            <div class="method-note-label">METODOLOŠKA NAPOMENA</div>
            <strong>{html.escape(title)}</strong>
            <p>{html.escape(text)}</p>
        </aside>
        """,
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
        "Poslednje izvršavanje",
        "Operativni podaci poslednjeg uspešnog pokretanja modela.",
        [
            ("Horizont", f"{summary['horizon_hours']} h / {summary['horizon_days']} d"),
            ("Vremenski korak", f"{summary['step_minutes']} min"),
            ("Koraci po režimu", str(summary["steps"])),
            ("Generisani poslovi", str(summary["generated_jobs"])),
            ("Kontrolni režimi", str(summary["modes"])),
            ("Scheduler evaluacije", str(summary["scheduler_decisions"])),
            ("Vreme izvršavanja", f"{float(summary['execution_seconds']):.3f} s"),
            ("Status", str(summary["status"])),
        ],
    )


def style_figure(fig: go.Figure, height: int = 430, legend: bool = True) -> go.Figure:
    fig.update_layout(
        template="plotly_white",
        height=height,
        margin=dict(l=20, r=20, t=58, b=24),
        paper_bgcolor="#ffffff",
        plot_bgcolor="#ffffff",
        font=dict(
            family='"Segoe UI", Arial, sans-serif',
            size=13,
            color="#39463e",
        ),
        title_font=dict(
            size=15,
            color="#17211b",
            family='"Segoe UI", Arial, sans-serif',
        ),
        title_x=0.0,
        legend=dict(
            orientation="h",
            yanchor="bottom",
            y=1.02,
            xanchor="right",
            x=1,
            bgcolor="rgba(255,255,255,0)",
            font=dict(size=11, color="#4e5b53"),
        ),
        showlegend=legend,
        hoverlabel=dict(bgcolor="#17211b", font_color="#ffffff", bordercolor="#17211b"),
    )
    fig.update_xaxes(
        showgrid=False,
        zeroline=False,
        showline=True,
        linewidth=1,
        linecolor="#d9dfdb",
        tickfont=dict(color="#667169"),
        title_font=dict(color="#4e5b53"),
    )
    fig.update_yaxes(
        gridcolor="#edf0ee",
        zeroline=False,
        showline=True,
        linewidth=1,
        linecolor="#d9dfdb",
        tickfont=dict(color="#667169"),
        title_font=dict(color="#4e5b53"),
    )
    return fig


PLOT_CONFIG = {
    "displaylogo": False,
    "responsive": True,
    "scrollZoom": False,
    "modeBarButtonsToRemove": ["lasso2d", "select2d"],
    "toImageButtonOptions": {"format": "png", "scale": 3},
}
