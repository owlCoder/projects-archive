from __future__ import annotations

import plotly.graph_objects as go
import streamlit as st
from plotly.subplots import make_subplots

from simulator.engine import SimulationResult
from simulator.profiles import ExternalProfiles
from ui import PALETTE, PLOT_CONFIG, kpi_cards, section, style_figure
from .common import kw, pct, windowed


def render_energy(base: SimulationResult, full: SimulationResult, active_external: ExternalProfiles, comparison: dict[str, float]) -> None:
    section("Energetski odziv sistema", "Analiza spoljnog energetskog profila i reakcije Full Flex kontrolera na cenu, OIE, mrežna ograničenja i GPU power cap.")
    profile = active_external.frame.copy()
    ts = full.timeseries.copy()
    e1, e2 = st.columns([1, 1.35])
    with e1:
        energy_period = st.selectbox("Vremenski prozor", ["24 h", "48 h", "Ceo period"], index=2, key="energy_period")
    with e2:
        energy_view = st.segmented_control("Prikaz", ["Cena i OIE", "Mreža", "GPU kontrola"], default="Cena i OIE", label_visibility="collapsed", key="energy_view")
    profile_view = windowed(profile, energy_period)
    ts_view = windowed(ts, energy_period)

    if energy_view == "Cena i OIE":
        fig = make_subplots(specs=[[{"secondary_y": True}]])
        fig.add_trace(go.Scatter(x=profile_view["timestamp"], y=profile_view["price_eur_mwh"], name="Cena", line=dict(color="#3f4944", width=1.9)), secondary_y=False)
        fig.add_trace(go.Scatter(x=profile_view["timestamp"], y=profile_view["renewable_kw"], name="Raspoloživo OIE", line=dict(color=PALETTE["green"], width=2.0)), secondary_y=True)
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["renewable_used_kw"], name="Iskorišćeno OIE", line=dict(color=PALETTE["blue"], width=1.7, dash="dot")), secondary_y=True)
        fig.update_yaxes(title_text="EUR/MWh", secondary_y=False)
        fig.update_yaxes(title_text="kW", secondary_y=True)
        fig.update_layout(title="Ulazni profil / cena i obnovljivi izvori", hovermode="x unified")
    elif energy_view == "Mreža":
        fig = go.Figure()
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["grid_power_kw"], name="Full Flex", line=dict(color=PALETTE["green"], width=2.2)))
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["grid_limit_kw"], name="Limit mreže", line=dict(color=PALETTE["red"], width=1.4, dash="dash")))
        base_view = windowed(base.timeseries, energy_period)
        fig.add_trace(go.Scatter(x=base_view["timestamp"], y=base_view["grid_power_kw"], name="Baseline", line=dict(color="#7d8580", width=1.6)))
        fig.update_layout(title="Mrežni odziv / povlačenje snage", yaxis_title="kW", hovermode="x unified")
    else:
        fig = make_subplots(specs=[[{"secondary_y": True}]])
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["cap_ratio"] * 100, name="Power cap", line=dict(color="#18221d", width=2.0)), secondary_y=False)
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["gpu_utilization_pct"], name="GPU utilization", line=dict(color=PALETTE["blue"], width=1.8)), secondary_y=False)
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["backlog_gpu_hours"], name="Backlog", line=dict(color=PALETTE["amber"], width=1.7)), secondary_y=True)
        fig.update_yaxes(title_text="%", secondary_y=False)
        fig.update_yaxes(title_text="GPU h", secondary_y=True)
        fig.update_layout(title="Kontrolni odziv / GPU cap i backlog", hovermode="x unified")
    st.plotly_chart(style_figure(fig, 550), width="stretch", config=PLOT_CONFIG)

    section("Energetski pokazatelji", "Agregirane vrednosti Full Flex režima i promena u odnosu na referentni baseline.")
    kpi_cards(
        [
            ("Energija iz mreže", f"{full.summary['grid_energy_kwh']:,.0f} kWh", f"{comparison['grid_energy_reduction_pct']:.1f}% manje od baseline", "good" if comparison["grid_energy_reduction_pct"] >= 0 else "bad"),
            ("Iskorišćenje OIE", pct(full.summary["renewable_utilization_pct"]), f"{full.summary['renewable_used_kwh']:,.0f} kWh iskorišćeno", ""),
            ("Peak data centra", kw(full.summary["peak_dc_kw"]), "uključen PUE", ""),
            ("Ograničenje GPU snage, prosek", pct(full.summary["avg_power_cap_pct"]), "tokom aktivnog GPU rada", ""),
            ("Usklađenost sa mrežom", pct(full.summary["grid_event_compliance_pct"]), "tokom mrežnog događaja", "good" if full.summary["grid_event_compliance_pct"] >= 99.9 else "bad"),
        ]
    )
