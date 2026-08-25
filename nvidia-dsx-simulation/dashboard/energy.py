from __future__ import annotations

import plotly.graph_objects as go
import streamlit as st
from plotly.subplots import make_subplots

from simulator.engine import SimulationResult
from simulator.profiles import ExternalProfiles
from ui import PLOT_CONFIG, kpi_cards, section, style_figure
from .common import kw, pct, windowed

def render_energy(base: SimulationResult, full: SimulationResult, active_external: ExternalProfiles, comparison: dict[str, float]) -> None:
    section("Energetika i mreza", "Spoljni energetski profil i reakcija Full Flex kontrolera kroz cenu, OIE, mrezna ogranicenja i GPU power cap.")
    profile = active_external.frame.copy()
    ts = full.timeseries.copy()
    e1, e2 = st.columns([1, 1.35])
    with e1:
        energy_period = st.selectbox("Period prikaza", ["24 h", "48 h", "Ceo period"], index=2, key="energy_period")
    with e2:
        energy_view = st.segmented_control("Prikaz", ["Cena i OIE", "Mreza", "GPU kontrola"], default="Cena i OIE", label_visibility="collapsed", key="energy_view")
    profile_view = windowed(profile, energy_period)
    ts_view = windowed(ts, energy_period)

    if energy_view == "Cena i OIE":
        fig = make_subplots(specs=[[{"secondary_y": True}]])
        fig.add_trace(go.Scatter(x=profile_view["timestamp"], y=profile_view["price_eur_mwh"], name="Cena", line=dict(color="#334155", width=2.1)), secondary_y=False)
        fig.add_trace(go.Scatter(x=profile_view["timestamp"], y=profile_view["renewable_kw"], name="Raspolozivo OIE", line=dict(color="#2f7a19", width=2.1)), secondary_y=True)
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["renewable_used_kw"], name="Iskorisceno OIE", line=dict(color="#2563eb", width=1.7, dash="dot")), secondary_y=True)
        fig.update_yaxes(title_text="EUR/MWh", secondary_y=False)
        fig.update_yaxes(title_text="kW", secondary_y=True)
        fig.update_layout(title="Cena energije i obnovljivi izvori", hovermode="x unified")
    elif energy_view == "Mreza":
        fig = go.Figure()
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["grid_power_kw"], name="Full Flex", line=dict(color="#326b18", width=2.2)))
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["grid_limit_kw"], name="Limit mreze", line=dict(color="#b42318", width=1.5, dash="dash")))
        base_view = windowed(base.timeseries, energy_period)
        fig.add_trace(go.Scatter(x=base_view["timestamp"], y=base_view["grid_power_kw"], name="Baseline", line=dict(color="#94a3b8", width=1.7)))
        fig.update_layout(title="Povlacenje snage iz mreze", yaxis_title="kW", hovermode="x unified")
    else:
        fig = make_subplots(specs=[[{"secondary_y": True}]])
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["cap_ratio"] * 100, name="Power cap", line=dict(color="#0f172a", width=2.1)), secondary_y=False)
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["gpu_utilization_pct"], name="GPU iskoriscenje", line=dict(color="#2563eb", width=1.8)), secondary_y=False)
        fig.add_trace(go.Scatter(x=ts_view["timestamp"], y=ts_view["backlog_gpu_hours"], name="Backlog", line=dict(color="#9a6700", width=1.7)), secondary_y=True)
        fig.update_yaxes(title_text="%", secondary_y=False)
        fig.update_yaxes(title_text="GPU h", secondary_y=True)
        fig.update_layout(title="GPU kontrola i backlog", hovermode="x unified")
    st.plotly_chart(style_figure(fig, 540), width="stretch", config=PLOT_CONFIG)

    kpi_cards(
        [
            ("Energija iz mreze", f"{full.summary['grid_energy_kwh']:,.0f} kWh", f"{comparison['grid_energy_reduction_pct']:.1f}% manje od baseline", "good" if comparison["grid_energy_reduction_pct"] >= 0 else "bad"),
            ("Iskoriscenje OIE", pct(full.summary["renewable_utilization_pct"]), f"{full.summary['renewable_used_kwh']:,.0f} kWh iskorisceno", ""),
            ("Peak data centra", kw(full.summary["peak_dc_kw"]), "ukljucen PUE", ""),
            ("Prosecan power cap", pct(full.summary["avg_power_cap_pct"]), "dok postoje aktivni GPU", ""),
            ("Grid uskladjenost", pct(full.summary["grid_event_compliance_pct"]), "tokom grid dogadjaja", "good" if full.summary["grid_event_compliance_pct"] >= 99.9 else "bad"),
        ]
    )
