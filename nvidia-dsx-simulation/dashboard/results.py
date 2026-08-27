from __future__ import annotations

import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

from simulator.engine import SimulationResult
from simulator.io import summary_table
from simulator.profiles import ExternalProfiles
from ui import PALETTE, PLOT_CONFIG, kpi_cards, notice, section, style_figure
from .common import MODES, hours, kw, money, pct


MODE_COLORS = {"Baseline": "#7d8580", "Workload Flex": "#315f86", "Full Flex": "#2f6b2f"}


def _no_results() -> None:
    section("Rezultati eksperimenta", "Rezultati se prikazuju tek nakon uspešnog pokretanja simulacije.")
    notice("Još nema izvršenog eksperimenta. Pređi na tab Eksperiment, izaberi profil i pokreni simulaciju.", "warning")


def render_results(
    results: dict[str, SimulationResult] | None,
    active_external: ExternalProfiles | None,
    comparison: dict[str, float] | None,
) -> None:
    if st.button("← Nazad na eksperiment", key="back_to_experiment"):
        st.session_state["navigation"] = "Eksperiment"
        st.rerun()

    if not results or comparison is None:
        _no_results()
        return

    base = results["Baseline"]
    full = results["Full Flex"]
    section("Rezultati poslednjeg eksperimenta", "Sva tri režima koriste isti workload i isti ulazni energetski profil.")
    kpi_cards(
        [
            ("Trošak Full Flex", money(full.summary["cost_eur"]), f"{comparison['cost_saving_pct']:+.1f}% prema baseline", "good" if comparison["cost_saving_pct"] >= 0 else "bad"),
            ("Peak mreže", kw(full.summary["peak_grid_kw"]), f"{comparison['peak_grid_reduction_pct']:+.1f}% prema baseline", "good" if comparison["peak_grid_reduction_pct"] >= 0 else "bad"),
            ("Udeo OIE", pct(full.summary["renewable_share_pct"]), f"{comparison['renewable_share_gain_pp']:+.1f} pp prema baseline", "good" if comparison["renewable_share_gain_pp"] >= 0 else ""),
            ("Prosečno kašnjenje", hours(full.summary["avg_start_delay_h"]), f"rok prekoračen kod {full.summary['deadline_violation_pct']:.1f}% poslova", "warn" if full.summary["deadline_violation_pct"] > 0 else ""),
        ]
    )

    metrics_tab, jobs_tab, table_tab = st.tabs(["Metrike i grafici", "AI poslovi", "Tabela rezultata"])
    with metrics_tab:
        section("Mrežni odziv", "Poređenje snage povučene iz mreže i dozvoljenog limita tokom eksperimenta.")
        fig = go.Figure()
        for name in MODES:
            frame = results[name].timeseries
            fig.add_trace(go.Scatter(x=frame["timestamp"], y=frame["grid_power_kw"], name=name, line=dict(color=MODE_COLORS[name], width=2.0)))
        fig.add_trace(go.Scatter(x=full.timeseries["timestamp"], y=full.timeseries["grid_limit_kw"], name="Limit mreže", line=dict(color=PALETTE["red"], width=1.4, dash="dash")))
        fig.update_layout(title="Snaga mreže kroz vreme", yaxis_title="kW", hovermode="x unified")
        st.plotly_chart(style_figure(fig, 460), width="stretch", config=PLOT_CONFIG)

        summary = summary_table(results)
        left, right = st.columns(2)
        with left:
            bar = px.bar(summary, x="Scenario", y="Cena [EUR]", color="Scenario", color_discrete_map=MODE_COLORS, text_auto=".0f", title="Trošak energije")
            st.plotly_chart(style_figure(bar, 360, legend=False), width="stretch", config=PLOT_CONFIG)
        with right:
            peak = px.bar(summary, x="Scenario", y="Peak mreže [kW]", color="Scenario", color_discrete_map=MODE_COLORS, text_auto=".1f", title="Vršna snaga mreže")
            st.plotly_chart(style_figure(peak, 360, legend=False), width="stretch", config=PLOT_CONFIG)

        if active_external is not None:
            profile = active_external.frame
            profile_fig = go.Figure()
            profile_fig.add_trace(go.Scatter(x=profile["timestamp"], y=profile["price_eur_mwh"], name="Cena", line=dict(color=PALETTE["blue"], width=1.8)))
            profile_fig.add_trace(go.Scatter(x=profile["timestamp"], y=profile["renewable_kw"], name="OIE", yaxis="y2", line=dict(color=PALETTE["green"], width=1.8)))
            profile_fig.update_layout(title="Ulazni profil / cena i OIE", yaxis_title="EUR/MWh", yaxis2=dict(title="kW", overlaying="y", side="right"), hovermode="x unified")
            st.plotly_chart(style_figure(profile_fig, 360), width="stretch", config=PLOT_CONFIG)

    with jobs_tab:
        jobs = full.jobs.copy()
        jobs["status"] = jobs["completed"].map({True: "Završen", False: "Nije završen"})
        section("AI workload", "Raspodela generisanih poslova i kašnjenja u Full Flex režimu.")
        left, right = st.columns([1.5, 1])
        with left:
            scatter = px.scatter(jobs, x="arrival_h", y="duration_h", size="gpus", color="priority", hover_data=["job_id", "flexible", "deadline_h", "start_delay_h"], title="Dolazak, trajanje i GPU zahtev", color_discrete_map={"HIGH": "#18221d", "MEDIUM": PALETTE["blue"], "LOW": "#9aa19d"})
            scatter.update_xaxes(title="Dolazak [h]")
            scatter.update_yaxes(title="Trajanje [h]")
            st.plotly_chart(style_figure(scatter, 430), width="stretch", config=PLOT_CONFIG)
        with right:
            delay = px.histogram(jobs[jobs["completed"]], x="start_delay_h", nbins=20, title="Raspodela kašnjenja")
            delay.update_xaxes(title="Kašnjenje [h]")
            delay.update_yaxes(title="Broj poslova")
            delay.update_traces(marker_color=PALETTE["green"])
            st.plotly_chart(style_figure(delay, 430, legend=False), width="stretch", config=PLOT_CONFIG)
        st.dataframe(jobs.head(120), width="stretch", hide_index=True, height=430)

    with table_tab:
        section("Uporedni pokazatelji", "Numerički rezultati poslednjeg eksperimenta.")
        st.dataframe(summary_table(results).style.format(precision=2), width="stretch", hide_index=True)
