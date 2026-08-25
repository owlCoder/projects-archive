from __future__ import annotations

import plotly.express as px
import streamlit as st

from simulator.engine import SimulationResult
from simulator.io import result_json, summary_table
from ui import PLOT_CONFIG, kpi_cards, section, style_figure
from .common import kw, money, pct


MODE_COLORS = {"Baseline": "#7d8580", "Workload Flex": "#315f86", "Full Flex": "#2f6b2f"}


def render_comparison(results: dict[str, SimulationResult], comparison: dict[str, float]) -> None:
    base = results["Baseline"]
    full = results["Full Flex"]
    section("Komparativna analiza", "Tri kontrolna rezima koriste isti workload, seed i energetski profil, pa razlike poticu samo od strategije upravljanja.")
    table = summary_table(results)
    st.dataframe(table.style.format(precision=2), width="stretch", hide_index=True)

    section("Graficki pregled", "Poredjenje pojedinacne metrike i zajednickog odnosa troska i vrsne snage.")
    left, right = st.columns([1.15, 1])
    with left:
        metric_choice = st.selectbox("Izabrana metrika", ["Cena [EUR]", "Peak mreze [kW]", "Energija mreze [kWh]", "Obnovljivi udeo [%]", "Prosecno kasnjenje [h]", "Gubitak performansi [%]"], key="compare_metric")
        bar = px.bar(table, x="Scenario", y=metric_choice, text_auto=".2f", title=f"Kontrolni rezimi / {metric_choice}")
        bar.update_traces(marker_color=[MODE_COLORS[name] for name in table["Scenario"]], textposition="outside")
        st.plotly_chart(style_figure(bar, 450, legend=False), width="stretch", config=PLOT_CONFIG)
    with right:
        tradeoff = px.scatter(table, x="Cena [EUR]", y="Peak mreze [kW]", text="Scenario", size="Obnovljivi udeo [%]", title="Trade-off / trosak i vrsna snaga")
        tradeoff.update_traces(marker=dict(color=[MODE_COLORS[name] for name in table["Scenario"]], sizemin=12, line=dict(width=1, color="#ffffff")), textposition="top center")
        st.plotly_chart(style_figure(tradeoff, 450, legend=False), width="stretch", config=PLOT_CONFIG)

    section("Efekat Full Flex kontrole", "Relativna promena kljucnih pokazatelja u odnosu na referentni baseline rezim.")
    kpi_cards(
        [
            ("Usteda cene", pct(comparison["cost_saving_pct"]), f"{money(base.summary['cost_eur'])} -> {money(full.summary['cost_eur'])}", "good" if comparison["cost_saving_pct"] >= 0 else "bad"),
            ("Smanjenje peak-a", pct(comparison["peak_grid_reduction_pct"]), f"{kw(base.summary['peak_grid_kw'])} -> {kw(full.summary['peak_grid_kw'])}", "good" if comparison["peak_grid_reduction_pct"] >= 0 else "bad"),
            ("Promena energije mreze", pct(comparison["grid_energy_reduction_pct"]), "Full Flex prema baseline", "good" if comparison["grid_energy_reduction_pct"] >= 0 else "bad"),
            ("Promena OIE udela", f"{comparison['renewable_share_gain_pp']:+.1f} pp", "Full Flex prema baseline", "good" if comparison["renewable_share_gain_pp"] >= 0 else "bad"),
            ("Promena kasnjenja", f"{comparison['delay_change_h']:+.2f} h", "cena fleksibilnosti", "warn" if comparison["delay_change_h"] > 0 else ""),
        ]
    )

    section("Eksport merenja", "Rezultati su dostupni kao vremenske serije, tabela poslova, JSON zapis i zbirno poredjenje rezima.")
    d1, d2, d3, d4 = st.columns(4)
    d1.download_button("Time series / CSV", full.timeseries.to_csv(index=False).encode("utf-8"), "full_flex_timeseries.csv", "text/csv", width="stretch")
    d2.download_button("AI poslovi / CSV", full.jobs.to_csv(index=False).encode("utf-8"), "full_flex_jobs.csv", "text/csv", width="stretch")
    d3.download_button("Full Flex / JSON", result_json(full), "full_flex_result.json", "application/json", width="stretch")
    d4.download_button("Poredjenje / CSV", table.to_csv(index=False).encode("utf-8"), "scenario_comparison.csv", "text/csv", width="stretch")