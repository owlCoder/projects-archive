from __future__ import annotations

import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.io import summary_table
from ui import PALETTE, PLOT_CONFIG, html_block, kpi_cards, section, style_figure
from .common import config_table, hours, kw, money, pct


def render_report(
    results: dict[str, SimulationResult],
    active_config: SimulationConfig,
    comparison: dict[str, float],
    scenario_label: str,
) -> None:
    base = results["Baseline"]
    full = results["Full Flex"]
    html_block(
        f"""
        <div class="report-header">
            <div class="report-kicker">Eksperimentalni izveštaj / DSX-FLEX-1</div>
            <div class="report-title">Simulacija fleksibilne potrošnje AI data centra</div>
            <div class="report-meta">SCENARIO {scenario_label} · T={active_config.days} d · N_GPU={active_config.num_gpus} · dt={active_config.step_minutes} min · seed={active_config.seed}</div>
        </div>
        """,
    )
    kpi_cards(
        [
            ("Ušteda troška", pct(comparison["cost_saving_pct"]), f"Full Flex: {money(full.summary['cost_eur'])}", "good" if comparison["cost_saving_pct"] >= 0 else "bad"),
            ("Smanjenje peak-a", pct(comparison["peak_grid_reduction_pct"]), f"Full Flex: {kw(full.summary['peak_grid_kw'])}", "good" if comparison["peak_grid_reduction_pct"] >= 0 else "bad"),
            ("Udeo OIE", pct(full.summary["renewable_share_pct"]), f"iskorišćenje {full.summary['renewable_utilization_pct']:.1f}%", ""),
            ("Kašnjenje", hours(full.summary["avg_start_delay_h"]), f"rokovi {full.summary['deadline_violation_pct']:.1f}%", ""),
            ("Usklađenost sa mrežom", pct(full.summary["grid_event_compliance_pct"]), "Full Flex", "good" if full.summary["grid_event_compliance_pct"] >= 99.9 else "bad"),
        ]
    )

    section("Rezime nalaza", "Full Flex i baseline koriste identičan ulazni profil i isti skup poslova, tako da je razlika posledica isključivo kontrolne strategije.")
    st.markdown(
        f"Full Flex je promenio trošak energije za **{-comparison['cost_saving_pct']:+.1f}%**, vršnu snagu iz mreže za **{-comparison['peak_grid_reduction_pct']:+.1f}%**, a udeo obnovljive energije za **{comparison['renewable_share_gain_pp']:+.1f} procentnih poena**. Prosečno kašnjenje pokretanja poslova iznosi **{full.summary['avg_start_delay_h']:.2f} h**, uz **{full.summary['avg_performance_loss_pct']:.2f}%** prosečnog gubitka performansi usled power capping-a."
    )

    section("Zbirni rezultati", "Tabela rezultata za sva tri kontrolna režima aktivnog eksperimenta.")
    report_table = summary_table(results)
    st.dataframe(report_table.style.format(precision=2), width="stretch", hide_index=True)

    section("Vremenski odziv mreže", "Poređenje referentnog i Full Flex režima sa aktivnim ograničenjem snage mreže.")
    report_power = go.Figure()
    report_power.add_trace(go.Scatter(x=base.timeseries["timestamp"], y=base.timeseries["grid_power_kw"], name="Baseline", line=dict(color="#7d8580", width=1.6)))
    report_power.add_trace(go.Scatter(x=full.timeseries["timestamp"], y=full.timeseries["grid_power_kw"], name="Full Flex", line=dict(color=PALETTE["green"], width=2.1)))
    report_power.add_trace(go.Scatter(x=full.timeseries["timestamp"], y=full.timeseries["grid_limit_kw"], name="Limit mreže", line=dict(color=PALETTE["red"], width=1.3, dash="dash")))
    report_power.update_layout(title="Mrežni odziv / snaga povučena iz mreže", yaxis_title="kW", hovermode="x unified")
    st.plotly_chart(style_figure(report_power, 450), width="stretch", config=PLOT_CONFIG)

    section("Parametri i uporedni pokazatelji", "Aktivna konfiguracija modela i osnovno poređenje ekonomskog i energetskog ishoda.")
    c1, c2 = st.columns([1, 1.25])
    with c1:
        st.dataframe(config_table(active_config), width="stretch", hide_index=True, height=500)
    with c2:
        report_cost = px.bar(report_table, x="Scenario", y=["Cena [EUR]", "Peak mreže [kW]"], barmode="group", title="Kontrolni režimi / ključni pokazatelji")
        report_cost.update_layout(bargap=0.24)
        st.plotly_chart(style_figure(report_cost, 465), width="stretch", config=PLOT_CONFIG)
    st.caption("Prikaz Izveštaj je optimizovan za štampu. Kontrolni paneli i interaktivni elementi se uklanjaju kroz browser Print/PDF.")
