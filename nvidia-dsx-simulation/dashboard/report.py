from __future__ import annotations

import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.io import summary_table
from ui import PLOT_CONFIG, kpi_cards, section, style_figure
from .common import config_table, hours, kw, money, pct

def render_report(
    results: dict[str, SimulationResult],
    active_config: SimulationConfig,
    comparison: dict[str, float],
    scenario_label: str,
) -> None:
    base = results["Baseline"]
    full = results["Full Flex"]
    st.markdown(
        f"""
        <div class="report-header">
            <div class="report-kicker">Rezime simulacije</div>
            <div class="report-title">DSX Flex-inspired upravljanje AI data centrom</div>
            <div class="report-meta">Scenario: {scenario_label} · {active_config.days} dana · {active_config.num_gpus} GPU · korak {active_config.step_minutes} min</div>
        </div>
        """,
        unsafe_allow_html=True,
    )
    kpi_cards(
        [
            ("Usteda troska", pct(comparison["cost_saving_pct"]), f"Full Flex: {money(full.summary['cost_eur'])}", "good" if comparison["cost_saving_pct"] >= 0 else "bad"),
            ("Smanjenje peak-a", pct(comparison["peak_grid_reduction_pct"]), f"Full Flex: {kw(full.summary['peak_grid_kw'])}", "good" if comparison["peak_grid_reduction_pct"] >= 0 else "bad"),
            ("Obnovljivi udeo", pct(full.summary["renewable_share_pct"]), f"iskoriscenje {full.summary['renewable_utilization_pct']:.1f}%", ""),
            ("Kasnjenje", hours(full.summary["avg_start_delay_h"]), f"rokovi {full.summary['deadline_violation_pct']:.1f}%", ""),
            ("Grid uskladjenost", pct(full.summary["grid_event_compliance_pct"]), "Full Flex", "good" if full.summary["grid_event_compliance_pct"] >= 99.9 else "bad"),
        ]
    )
    section("Zakljucni rezultat", "Full Flex se poredi sa baseline rezimom nad potpuno istim ulaznim profilom i istim skupom AI poslova.")
    st.markdown(
        f"Full Flex je promenio trosak energije za **{-comparison['cost_saving_pct']:+.1f}%**, vrsnu snagu iz mreze za **{-comparison['peak_grid_reduction_pct']:+.1f}%**, a udeo obnovljive energije za **{comparison['renewable_share_gain_pp']:+.1f} procentnih poena**. Prosecno kasnjenje pokretanja poslova iznosi **{full.summary['avg_start_delay_h']:.2f} h**, uz **{full.summary['avg_performance_loss_pct']:.2f}%** prosecnog gubitka performansi usled power capping-a."
    )
    report_table = summary_table(results)
    st.dataframe(report_table.style.format(precision=2), width="stretch", hide_index=True)

    report_power = go.Figure()
    report_power.add_trace(go.Scatter(x=base.timeseries["timestamp"], y=base.timeseries["grid_power_kw"], name="Baseline", line=dict(color="#94a3b8", width=1.7)))
    report_power.add_trace(go.Scatter(x=full.timeseries["timestamp"], y=full.timeseries["grid_power_kw"], name="Full Flex", line=dict(color="#326b18", width=2.2)))
    report_power.add_trace(go.Scatter(x=full.timeseries["timestamp"], y=full.timeseries["grid_limit_kw"], name="Limit mreze", line=dict(color="#b42318", width=1.3, dash="dash")))
    report_power.update_layout(title="Snaga povucena iz mreze", yaxis_title="kW", hovermode="x unified")
    st.plotly_chart(style_figure(report_power, 430), width="stretch", config=PLOT_CONFIG)

    c1, c2 = st.columns([1, 1.25])
    with c1:
        st.dataframe(config_table(active_config), width="stretch", hide_index=True, height=500)
    with c2:
        report_cost = px.bar(report_table, x="Scenario", y=["Cena [EUR]", "Peak mreze [kW]"], barmode="group", title="Poredjenje kljucnih pokazatelja")
        st.plotly_chart(style_figure(report_cost, 455), width="stretch", config=PLOT_CONFIG)
    st.caption("Za stampanu verziju koristi Print iz browsera. Levi i desni kontrolni panel se automatski uklanjaju.")
