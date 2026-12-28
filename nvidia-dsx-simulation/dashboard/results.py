from __future__ import annotations

import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.io import summary_table
from simulator.profiles import ExternalProfiles
from ui import PALETTE, PLOT_CONFIG, kpi_cards, method_note, parameter_grid, section, style_figure
from .common import MODES, config_fingerprint, config_table, hours, kw, money, pct


MODE_COLORS = {
    "Baseline": "#7c8580",
    "Workload Flex": "#3b6280",
    "Full Flex": "#2f6b4f",
}


def _no_results() -> None:
    section("Rezultati simulacije", "")
    st.info("Podesite parametre i pokrenite sva tri upravljačka režima.")


def _comparison_table(results: dict[str, SimulationResult]):
    return summary_table(results)


def _render_overview(
    results: dict[str, SimulationResult],
    comparison: dict[str, float],
    active_config: SimulationConfig,
    scenario_label: str,
) -> None:
    base = results["Baseline"]
    full = results["Full Flex"]
    metadata = st.session_state.get("run_metadata", {})

    section(
        "Sažetak rezultata",
        "Full Flex u odnosu na Baseline.",
    )
    kpi_cards(
        [
            (
                "Trošak energije",
                money(full.summary["cost_eur"]),
                f"{comparison['cost_saving_pct']:+.1f}% u odnosu na Baseline",
                "good" if comparison["cost_saving_pct"] >= 0 else "bad",
            ),
            (
                "Vršna snaga mreže",
                kw(full.summary["peak_grid_kw"]),
                f"{comparison['peak_grid_reduction_pct']:+.1f}% u odnosu na Baseline",
                "good" if comparison["peak_grid_reduction_pct"] >= 0 else "bad",
            ),
            (
                "Udeo obnovljive energije",
                pct(full.summary["renewable_share_pct"]),
                f"{comparison['renewable_share_gain_pp']:+.1f} procentnih poena u odnosu na Baseline",
                "good" if comparison["renewable_share_gain_pp"] >= 0 else "neutral",
            ),
            (
                "Prosečno kašnjenje",
                hours(full.summary["avg_start_delay_h"]),
                f"prekoračenje roka {full.summary['deadline_violation_pct']:.1f}%",
                "warn" if full.summary["deadline_violation_pct"] > 0 else "neutral",
            ),
        ]
    )

    parameter_grid(
        [
            ("Ispitivani scenario", metadata.get("scenario", scenario_label)),
            ("Izvor podataka", metadata.get("data_source", "—")),
            ("Konfiguracioni ID", metadata.get("config_id", config_fingerprint(active_config))),
            ("Početno stanje generatora", str(metadata.get("seed", active_config.seed))),
            ("Broj poslova", str(int(base.summary["total_jobs"]))),
            ("Vremenski korak", f"{active_config.step_minutes} min"),
        ],
        title="Reproduktivnost eksperimenta",
    )
    method_note(
        "Tumačenje razlika",
        "Sva tri režima koriste isti skup poslova i isti energetski vremenski niz. Prikazane razlike zato predstavljaju efekat upravljačke politike u datoj postavci simulacije.",
    )

    summary = _comparison_table(results)
    st.dataframe(summary.style.format(precision=2), width="stretch", hide_index=True)


def _render_timeseries(
    results: dict[str, SimulationResult],
    active_external: ExternalProfiles | None,
) -> None:
    full = results["Full Flex"]
    section(
        "Vremenske serije",
        "Snaga preuzeta iz mreže tokom simulacionog horizonta.",
    )
    fig = go.Figure()
    for name in MODES:
        frame = results[name].timeseries
        fig.add_trace(
            go.Scatter(
                x=frame["timestamp"],
                y=frame["grid_power_kw"],
                name=name,
                line=dict(color=MODE_COLORS[name], width=2.0),
            )
        )
    fig.add_trace(
        go.Scatter(
            x=full.timeseries["timestamp"],
            y=full.timeseries["grid_limit_kw"],
            name="Mrežni limit",
            line=dict(color=PALETTE["red"], width=1.4, dash="dash"),
        )
    )
    fig.update_layout(title="Snaga preuzeta iz mreže", yaxis_title="kW", hovermode="x unified")
    st.plotly_chart(style_figure(fig, 470), width="stretch", config=PLOT_CONFIG)

    summary = _comparison_table(results)
    left, right = st.columns(2)
    with left:
        cost = px.bar(
            summary,
            x="Režim upravljanja",
            y="Trošak energije [EUR]",
            color="Režim upravljanja",
            color_discrete_map=MODE_COLORS,
            text_auto=".0f",
            title="Ukupan trošak električne energije",
        )
        st.plotly_chart(style_figure(cost, 360, legend=False), width="stretch", config=PLOT_CONFIG)
    with right:
        peak = px.bar(
            summary,
            x="Režim upravljanja",
            y="Vršna snaga mreže [kW]",
            color="Režim upravljanja",
            color_discrete_map=MODE_COLORS,
            text_auto=".1f",
            title="Vršna snaga mreže",
        )
        st.plotly_chart(style_figure(peak, 360, legend=False), width="stretch", config=PLOT_CONFIG)

    if active_external is not None:
        profile = active_external.frame
        profile_fig = go.Figure()
        profile_fig.add_trace(
            go.Scatter(
                x=profile["timestamp"],
                y=profile["price_eur_mwh"],
                name="Cena",
                line=dict(color=PALETTE["blue"], width=1.8),
            )
        )
        profile_fig.add_trace(
            go.Scatter(
                x=profile["timestamp"],
                y=profile["renewable_kw"],
                name="OIE",
                yaxis="y2",
                line=dict(color=PALETTE["green"], width=1.8),
            )
        )
        profile_fig.update_layout(
            title="Ulazni energetski profil",
            yaxis_title="EUR/MWh",
            yaxis2=dict(title="kW", overlaying="y", side="right"),
            hovermode="x unified",
        )
        st.plotly_chart(style_figure(profile_fig, 380), width="stretch", config=PLOT_CONFIG)


def _render_workload(results: dict[str, SimulationResult]) -> None:
    full = results["Full Flex"]
    jobs = full.jobs.copy()
    jobs["status"] = jobs["completed"].map({True: "Završen", False: "Nije završen"})
    jobs_plot = jobs.copy()
    jobs_plot["priority"] = jobs_plot["priority"].map(
        {"HIGH": "Visok", "MEDIUM": "Srednji", "LOW": "Nizak"}
    )
    section(
        "Analiza radnog opterećenja",
        "Raspodela zahteva, resursa i kašnjenja po poslovima.",
    )
    left, right = st.columns([1.55, 1])
    with left:
        scatter = px.scatter(
            jobs_plot,
            x="arrival_h",
            y="duration_h",
            size="gpus",
            color="priority",
            hover_data=["job_id", "flexible", "deadline_h", "start_delay_h"],
            title="Dolazak, trajanje i zahtev za GPU resursima",
            color_discrete_map={
                "Visok": "#17211b",
                "Srednji": PALETTE["blue"],
                "Nizak": "#9aa29d",
            },
            labels={
                "arrival_h": "Dolazak [h]",
                "duration_h": "Trajanje [h]",
                "gpus": "Broj GPU uređaja",
                "priority": "Prioritet",
            },
        )
        scatter.update_layout(legend_title_text="Prioritet")
        st.plotly_chart(style_figure(scatter, 430), width="stretch", config=PLOT_CONFIG)
        st.caption("Veličina tačke predstavlja broj GPU uređaja; boja označava prioritet posla.")
    with right:
        delay = px.histogram(
            jobs[jobs["completed"]],
            x="start_delay_h",
            nbins=20,
            title="Raspodela kašnjenja početka",
            labels={"start_delay_h": "Kašnjenje [h]"},
        )
        delay.update_xaxes(title="Kašnjenje [h]")
        delay.update_yaxes(title="Broj poslova")
        delay.update_traces(marker_color=PALETTE["green"])
        st.plotly_chart(style_figure(delay, 430, legend=False), width="stretch", config=PLOT_CONFIG)

    jobs_view = jobs.drop(columns=["completed"]).rename(
        columns={
            "job_id": "ID posla",
            "arrival_h": "Dolazak [h]",
            "gpus": "GPU uređaji",
            "duration_h": "Trajanje [h]",
            "priority": "Prioritet",
            "flexible": "Fleksibilan",
            "deadline_h": "Rok [h]",
            "started_h": "Početak [h]",
            "completed_h": "Završetak [h]",
            "start_delay_h": "Kašnjenje početka [h]",
            "performance_loss_pct": "Gubitak performansi [%]",
            "deadline_violation": "Prekoračen rok",
            "status": "Status",
        }
    )
    for column in ("Fleksibilan", "Prekoračen rok"):
        jobs_view[column] = jobs_view[column].map({True: "✓", False: "—"})
    st.dataframe(jobs_view, width="stretch", hide_index=True, height=440)


def _render_audit(
    results: dict[str, SimulationResult],
    active_config: SimulationConfig,
) -> None:
    section(
        "Podaci i evidencija simulacije",
        "Konfiguracija, događaji i izvoz podataka.",
    )
    config_df = config_table(active_config)
    summary_df = _comparison_table(results)
    events = results["Full Flex"].events.copy()

    config_col, export_col = st.columns([1.2, 1])
    with config_col:
        st.markdown("**Konfiguracija**")
        st.dataframe(config_df, width="stretch", hide_index=True, height=300)
    with export_col:
        st.markdown("**Izvoz**")
        st.download_button(
            "Preuzmi zbirne rezultate (CSV)",
            summary_df.to_csv(index=False).encode("utf-8"),
            "dsx_flex_summary.csv",
            "text/csv",
            width="stretch",
        )
        st.download_button(
            "Preuzmi vremensku seriju (CSV)",
            results["Full Flex"].timeseries.to_csv(index=False).encode("utf-8"),
            "dsx_flex_timeseries.csv",
            "text/csv",
            width="stretch",
        )
        st.download_button(
            "Preuzmi podatke o poslovima (CSV)",
            results["Full Flex"].jobs.to_csv(index=False).encode("utf-8"),
            "dsx_flex_jobs.csv",
            "text/csv",
            width="stretch",
        )

    st.markdown("**Događaji upravljača — Full Flex**")
    if events.empty:
        st.caption("Tokom simulacije nisu zabeleženi diskretni događaji upravljača.")
    else:
        event_labels = {
            "GRID_EVENT_START": "Početak mrežnog događaja",
            "GRID_EVENT_END": "Kraj mrežnog događaja",
            "HIGH_PRICE": "Visoka cena energije",
            "RENEWABLE_SURPLUS": "Višak obnovljive energije",
            "POWER_CAP_CHANGE": "Promena ograničenja GPU snage",
            "JOB_DELAY": "Odlaganje poslova",
            "GRID_LIMIT_EXCEEDED": "Prekoračenje mrežnog limita",
            "GRID_COMPLIANCE_RESTORED": "Usklađenost sa mrežnim limitom obnovljena",
        }
        event_view = events.copy()
        event_view["category_label"] = event_view["category"].map(event_labels).fillna(event_view["category"])
        event_view = event_view.rename(
            columns={
                "timestamp": "Vreme",
                "category_label": "Događaj",
                "message": "Opis",
                "value": "Vrednost",
                "step": "Korak",
                "category": "Kod događaja",
            }
        )[["Vreme", "Događaj", "Opis", "Vrednost", "Korak", "Kod događaja"]]
        st.dataframe(event_view, width="stretch", hide_index=True, height=260)


def render_results(
    results: dict[str, SimulationResult] | None,
    active_external: ExternalProfiles | None,
    comparison: dict[str, float] | None,
    active_config: SimulationConfig,
    scenario_label: str,
) -> None:
    if st.button("← Izmeni postavku", key="back_to_experiment"):
        st.session_state["navigation"] = "Eksperiment"
        st.rerun()

    if not results or comparison is None:
        _no_results()
        return

    overview_tab, series_tab, workload_tab, audit_tab = st.tabs(
        ["Sažetak", "Vremenske serije", "Radno opterećenje", "Podaci i izvoz"]
    )
    with overview_tab:
        _render_overview(results, comparison, active_config, scenario_label)
    with series_tab:
        _render_timeseries(results, active_external)
    with workload_tab:
        _render_workload(results)
    with audit_tab:
        _render_audit(results, active_config)
