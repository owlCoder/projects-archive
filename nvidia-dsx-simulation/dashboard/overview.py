from __future__ import annotations

import plotly.graph_objects as go
import streamlit as st
from plotly.subplots import make_subplots

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.profiles import ExternalProfiles
from ui import PALETTE, PLOT_CONFIG, kpi_cards, section, status_panel, style_figure
from .common import MODES, hours, kw, money, pct, windowed


MODE_COLORS = {"Baseline": "#7d8580", "Workload Flex": "#315f86", "Full Flex": "#2f6b2f"}


def render_overview(
    results: dict[str, SimulationResult],
    active_config: SimulationConfig,
    active_external: ExternalProfiles,
    comparison: dict[str, float],
) -> None:
    base = results["Baseline"]
    full = results["Full Flex"]
    section("Rezultati eksperimenta", "Merni pokazatelji Full Flex režima u odnosu na referentni baseline za identičan workload i energetski profil.")
    kpi_cards(
        [
            ("Trošak energije", money(full.summary["cost_eur"]), f"{comparison['cost_saving_pct']:.1f}% manje od baseline", "good" if comparison["cost_saving_pct"] >= 0 else "bad"),
            ("Vršna snaga mreže", kw(full.summary["peak_grid_kw"]), f"{comparison['peak_grid_reduction_pct']:.1f}% smanjenje", "good" if comparison["peak_grid_reduction_pct"] >= 0 else "bad"),
            ("Udeo OIE", pct(full.summary["renewable_share_pct"]), f"{comparison['renewable_share_gain_pp']:+.1f} pp prema baseline", "good" if comparison["renewable_share_gain_pp"] >= 0 else "bad"),
            ("Kašnjenje posla", hours(full.summary["avg_start_delay_h"]), f"rok prekoračen kod {full.summary['deadline_violation_pct']:.1f}% poslova", "warn" if full.summary["deadline_violation_pct"] > 0 else ""),
            ("Usklađenost sa mrežom", pct(full.summary["grid_event_compliance_pct"]), f"ograničenje GPU snage, prosek {full.summary['avg_power_cap_pct']:.1f}%", "good" if full.summary["grid_event_compliance_pct"] >= 99.9 else "bad"),
        ]
    )

    section("Vremenska serija", "Izbor merene veličine, kontrolnog režima i vremenskog prozora za direktno poređenje odgovora sistema.")
    filter_a, filter_b, filter_c = st.columns([1.1, 1.65, 1])
    with filter_a:
        metric = st.selectbox("Merena veličina", ["Snaga mreže", "Snaga data centra", "Backlog", "GPU iskorišćenje"], key="overview_metric")
    with filter_b:
        shown = st.multiselect("Kontrolni režim", MODES, default=MODES, key="overview_modes")
    with filter_c:
        period = st.selectbox("Vremenski prozor", ["24 h", "48 h", "Ceo period"], index=2, key="overview_period")

    series_map = {
        "Snaga mreže": ("grid_power_kw", "kW"),
        "Snaga data centra": ("dc_power_kw", "kW"),
        "Backlog": ("backlog_gpu_hours", "GPU h"),
        "GPU iskorišćenje": ("gpu_utilization_pct", "%"),
    }
    column, unit = series_map[metric]
    fig = go.Figure()
    for name in shown:
        frame = windowed(results[name].timeseries, period)
        fig.add_trace(go.Scatter(x=frame["timestamp"], y=frame[column], name=name, line=dict(width=2.1, color=MODE_COLORS[name])))
    if metric == "Snaga mreže":
        frame = windowed(full.timeseries, period)
        fig.add_trace(go.Scatter(x=frame["timestamp"], y=frame["grid_limit_kw"], name="Limit mreže", line=dict(width=1.3, dash="dash", color=PALETTE["red"])))
    fig.update_layout(title=f"Odgovor sistema / {metric}", yaxis_title=unit, hovermode="x unified")
    st.plotly_chart(style_figure(fig, 520), width="stretch", config=PLOT_CONFIG)

    section("Stanje modela", "Parametri kontrolera i rezultat izvršenja koji pripadaju poslednjem aktivnom proračunu.")
    state_a, state_b = st.columns(2)
    with state_a:
        status_panel(
            "Kontrolna konfiguracija",
            "Aktivne logičke funkcije Full Flex modela.",
            [
                ("Pomeranje opterećenja", "UKLJUČENO" if active_config.enable_workload_shifting else "ISKLJUČENO"),
                ("Ograničenje GPU snage", "UKLJUČENO" if active_config.enable_power_capping else "ISKLJUČENO"),
                ("Raspoređivanje prema OIE", "UKLJUČENO" if active_config.renewable_aware else "ISKLJUČENO"),
                ("Reakcija na mrežu", "UKLJUČENO" if active_config.grid_response else "ISKLJUČENO"),
                ("Maksimalno odlaganje", f"{active_config.max_delay_hours:.1f} h"),
                ("Minimalno ograničenje snage", pct(active_config.min_power_cap_ratio * 100)),
            ],
        )
    with state_b:
        status_panel(
            "Izvršenje AI opterećenja",
            "Agregirani pokazatelji Full Flex simulacije.",
            [
                ("Završeni poslovi", f"{int(full.summary['completed_jobs'])} / {int(full.summary['total_jobs'])}"),
                ("Stopa završetka", pct(full.summary["completion_pct"])),
                ("Iskorišćenje GPU-a", pct(full.summary["avg_gpu_utilization_pct"])),
                ("Gubitak performansi", pct(full.summary["avg_performance_loss_pct"])),
                ("Energija iz mreže", f"{full.summary['grid_energy_kwh']:,.0f} kWh"),
                ("Iskorišćenje OIE", pct(full.summary["renewable_utilization_pct"])),
            ],
        )

    section("Ulazni energetski uslovi", "Cena električne energije i raspoloživa obnovljiva snaga tokom aktivnog eksperimentalnog horizonta.")
    profile = active_external.frame.copy()
    energy = make_subplots(specs=[[{"secondary_y": True}]])
    energy.add_trace(go.Scatter(x=profile["timestamp"], y=profile["price_eur_mwh"], name="Cena", line=dict(color="#3f4944", width=1.9)), secondary_y=False)
    energy.add_trace(go.Scatter(x=profile["timestamp"], y=profile["renewable_kw"], name="OIE", line=dict(color=PALETTE["green"], width=2.0)), secondary_y=True)
    energy.update_yaxes(title_text="EUR/MWh", secondary_y=False)
    energy.update_yaxes(title_text="kW", secondary_y=True)
    energy.update_layout(title="Ulazni profil / cena i OIE", hovermode="x unified")
    st.plotly_chart(style_figure(energy, 380), width="stretch", config=PLOT_CONFIG)
