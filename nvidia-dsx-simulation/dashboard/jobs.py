from __future__ import annotations

import plotly.express as px
import streamlit as st

from simulator.engine import SimulationResult
from ui import PALETTE, PLOT_CONFIG, kpi_cards, notice, section, style_figure
from .common import hours, pct


def render_jobs(full: SimulationResult) -> None:
    section("Workload uzorak", "Pregled pojedinacnih AI poslova, njihovih rokova, GPU zahteva i odziva Full Flex schedulera.")
    jobs = full.jobs.copy()
    jobs["status"] = jobs["completed"].map({True: "Zavrsen", False: "Nije zavrsen"})

    section("Filter uzorka", "Filtriranje ne menja simulaciju, vec samo skup poslova prikazan u analizi.")
    f1, f2, f3 = st.columns([1.2, 1.1, 1.2])
    with f1:
        priorities = st.multiselect("Prioritet", ["HIGH", "MEDIUM", "LOW"], default=["HIGH", "MEDIUM", "LOW"], key="jobs_priority")
    with f2:
        flexible_filter = st.selectbox("Fleksibilnost", ["Svi", "Fleksibilni", "Nefleksibilni"], key="jobs_flex")
    with f3:
        status_filter = st.multiselect("Status izvrsenja", ["Zavrsen", "Nije zavrsen"], default=["Zavrsen", "Nije zavrsen"], key="jobs_status")
    filtered = jobs[jobs["priority"].isin(priorities) & jobs["status"].isin(status_filter)].copy()
    if flexible_filter == "Fleksibilni":
        filtered = filtered[filtered["flexible"]]
    elif flexible_filter == "Nefleksibilni":
        filtered = filtered[~filtered["flexible"]]

    kpi_cards(
        [
            ("Broj poslova", str(len(filtered)), f"od ukupno {len(jobs)}", ""),
            ("Zavrseni", str(int(filtered["completed"].sum())), pct(100 * filtered["completed"].mean()) if len(filtered) else "0.0%", ""),
            ("Kasnjenje, prosek", hours(filtered.loc[filtered["completed"], "start_delay_h"].mean()) if filtered["completed"].any() else "0.00 h", "samo zavrseni poslovi", ""),
            ("Prekrsen rok", str(int(filtered["deadline_violation"].sum())), pct(100 * filtered["deadline_violation"].mean()) if len(filtered) else "0.0%", "bad" if filtered["deadline_violation"].any() else "good"),
            ("GPU zahtev, prosek", f"{filtered['gpus'].mean():.1f} GPU" if len(filtered) else "0 GPU", "po poslu", ""),
        ]
    )

    section("Distribucija poslova", "Polozaj poslova po vremenu dolaska i trajanju, uz raspodelu kasnjenja pokretanja.")
    chart_col, delay_col = st.columns([1.55, 1])
    with chart_col:
        if len(filtered):
            scatter = px.scatter(
                filtered,
                x="arrival_h",
                y="duration_h",
                size="gpus",
                color="priority",
                hover_data=["job_id", "flexible", "deadline_h", "start_delay_h", "deadline_violation"],
                category_orders={"priority": ["HIGH", "MEDIUM", "LOW"]},
                color_discrete_map={"HIGH": "#18221d", "MEDIUM": PALETTE["blue"], "LOW": "#9aa19d"},
                size_max=20,
                title="Workload / dolazak, trajanje i GPU zahtev",
            )
            scatter.update_xaxes(title="Dolazak [h]")
            scatter.update_yaxes(title="Trajanje [h]")
            st.plotly_chart(style_figure(scatter, 460), width="stretch", config=PLOT_CONFIG)
        else:
            notice("Nema poslova za izabrane filtere.", "warning")
    with delay_col:
        completed_jobs = filtered[filtered["completed"]].copy()
        if len(completed_jobs):
            delay_fig = px.histogram(completed_jobs, x="start_delay_h", nbins=20, title="Workload / raspodela kasnjenja")
            delay_fig.update_xaxes(title="Kasnjenje [h]")
            delay_fig.update_yaxes(title="Broj poslova")
            delay_fig.update_traces(marker_color=PALETTE["green"], marker_line_color="#ffffff", marker_line_width=0.5)
            st.plotly_chart(style_figure(delay_fig, 460, legend=False), width="stretch", config=PLOT_CONFIG)
        else:
            notice("Nema zavrsenih poslova za prikaz kasnjenja.", "warning")

    section("Registar poslova", "Tabelarni zapis svih atributa i ishoda za trenutno filtrirani skup poslova.")
    columns = ["job_id", "arrival_h", "gpus", "duration_h", "priority", "flexible", "deadline_h", "started_h", "completed_h", "start_delay_h", "performance_loss_pct", "deadline_violation", "status"]
    st.dataframe(filtered[columns], width="stretch", hide_index=True, height=520)