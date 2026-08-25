from __future__ import annotations

import plotly.graph_objects as go
import streamlit as st
from plotly.subplots import make_subplots

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.profiles import ExternalProfiles
from ui import PALETTE, PLOT_CONFIG, kpi_cards, section, status_panel, style_figure
from .common import MODES, hours, kw, money, pct, windowed

MODE_COLORS = {"Baseline": "#94a3b8", "Workload Flex": "#2563eb", "Full Flex": "#326b18"}

def render_overview(
    results: dict[str, SimulationResult],
    active_config: SimulationConfig,
    active_external: ExternalProfiles,
    comparison: dict[str, float],
) -> None:
    base = results["Baseline"]
    full = results["Full Flex"]
    section("Pregled rezultata", "Ključni pokazatelji Full Flex rezima u odnosu na baseline nad istim workload-om i energetskim profilom.")
    kpi_cards(
        [
            ("Trosak energije", money(full.summary["cost_eur"]), f"{comparison['cost_saving_pct']:.1f}% manje od baseline", "good" if comparison["cost_saving_pct"] >= 0 else "bad"),
            ("Peak mreze", kw(full.summary["peak_grid_kw"]), f"{comparison['peak_grid_reduction_pct']:.1f}% smanjenje", "good" if comparison["peak_grid_reduction_pct"] >= 0 else "bad"),
            ("Obnovljivi udeo", pct(full.summary["renewable_share_pct"]), f"{comparison['renewable_share_gain_pp']:+.1f} pp prema baseline", "good" if comparison["renewable_share_gain_pp"] >= 0 else "bad"),
            ("Prosecno kasnjenje", hours(full.summary["avg_start_delay_h"]), f"rok prekoracen kod {full.summary['deadline_violation_pct']:.1f}% poslova", "warn" if full.summary["deadline_violation_pct"] > 0 else ""),
            ("Grid uskladjenost", pct(full.summary["grid_event_compliance_pct"]), f"power cap prosek {full.summary['avg_power_cap_pct']:.1f}%", "good" if full.summary["grid_event_compliance_pct"] >= 99.9 else "bad"),
        ]
    )

    filter_a, filter_b, filter_c = st.columns([1.1, 1.65, 1])
    with filter_a:
        metric = st.selectbox("Metrika", ["Snaga mreze", "Snaga data centra", "Backlog", "GPU iskoriscenje"], key="overview_metric")
    with filter_b:
        shown = st.multiselect("Rezim", MODES, default=MODES, key="overview_modes")
    with filter_c:
        period = st.selectbox("Period", ["24 h", "48 h", "Ceo period"], index=2, key="overview_period")

    series_map = {
        "Snaga mreze": ("grid_power_kw", "kW"),
        "Snaga data centra": ("dc_power_kw", "kW"),
        "Backlog": ("backlog_gpu_hours", "GPU h"),
        "GPU iskoriscenje": ("gpu_utilization_pct", "%"),
    }
    column, unit = series_map[metric]
    fig = go.Figure()
    for name in shown:
        frame = windowed(results[name].timeseries, period)
        fig.add_trace(go.Scatter(x=frame["timestamp"], y=frame[column], name=name, line=dict(width=2.2, color=MODE_COLORS[name])))
    if metric == "Snaga mreze":
        frame = windowed(full.timeseries, period)
        fig.add_trace(go.Scatter(x=frame["timestamp"], y=frame["grid_limit_kw"], name="Limit mreze", line=dict(width=1.4, dash="dash", color=PALETTE["red"])))
    fig.update_layout(title=metric, yaxis_title=unit, hovermode="x unified")
    st.plotly_chart(style_figure(fig, 510), width="stretch", config=PLOT_CONFIG)

    state_a, state_b = st.columns(2)
    with state_a:
        status_panel(
            "Aktivni model",
            "Kontrole poslednje pokrenute simulacije.",
            [
                ("Workload shifting", "Ukljucen" if active_config.enable_workload_shifting else "Iskljucen"),
                ("GPU power capping", "Ukljucen" if active_config.enable_power_capping else "Iskljucen"),
                ("Renewable-aware", "Ukljucen" if active_config.renewable_aware else "Iskljucen"),
                ("Grid response", "Ukljucen" if active_config.grid_response else "Iskljucen"),
                ("Maksimalno odlaganje", f"{active_config.max_delay_hours:.1f} h"),
                ("Minimalni power cap", pct(active_config.min_power_cap_ratio * 100)),
            ],
        )
    with state_b:
        status_panel(
            "Izvrsenje",
            "Status AI poslova u Full Flex rezimu.",
            [
                ("Zavrseni poslovi", f"{int(full.summary['completed_jobs'])} / {int(full.summary['total_jobs'])}"),
                ("Stopa zavrsetka", pct(full.summary["completion_pct"])),
                ("Prosecna GPU iskoriscenost", pct(full.summary["avg_gpu_utilization_pct"])),
                ("Gubitak performansi", pct(full.summary["avg_performance_loss_pct"])),
                ("Energija iz mreze", f"{full.summary['grid_energy_kwh']:,.0f} kWh"),
                ("OIE iskoriscenje", pct(full.summary["renewable_utilization_pct"])),
            ],
        )

    section("Energetski kontekst", "Cena energije i raspoloziva obnovljiva snaga tokom aktivne simulacije.")
    profile = active_external.frame.copy()
    energy = make_subplots(specs=[[{"secondary_y": True}]])
    energy.add_trace(go.Scatter(x=profile["timestamp"], y=profile["price_eur_mwh"], name="Cena", line=dict(color="#334155", width=2)), secondary_y=False)
    energy.add_trace(go.Scatter(x=profile["timestamp"], y=profile["renewable_kw"], name="OIE", line=dict(color=PALETTE["green"], width=2)), secondary_y=True)
    energy.update_yaxes(title_text="EUR/MWh", secondary_y=False)
    energy.update_yaxes(title_text="kW", secondary_y=True)
    energy.update_layout(title="Cena energije i obnovljivi izvori", hovermode="x unified")
    st.plotly_chart(style_figure(energy, 360), width="stretch", config=PLOT_CONFIG)
