from __future__ import annotations

import pandas as pd
import plotly.express as px
import streamlit as st

from simulator.config import SimulationConfig
from simulator.engine import run_simulation
from simulator.metrics import compare_summaries
from simulator.profiles import ExternalProfiles
from ui import PALETTE, PLOT_CONFIG, notice, section, style_figure


def render_analysis(active_config: SimulationConfig, active_external: ExternalProfiles) -> None:
    section("Parametarska analiza osetljivosti", "Eksperimentalna promena udela fleksibilnih poslova i dozvoljenog odlaganja uz fiksirane ostale parametre modela.")
    with st.form("sensitivity_form"):
        a, b, c = st.columns(3)
        with a:
            sensitivity_days = st.slider("Horizont analize [d]", 1, min(7, active_config.days), min(3, active_config.days))
        with b:
            max_share = st.slider("Gornja granica fleksibilnosti [%]", 30, 80, 60, step=10)
        with c:
            max_delay = st.slider("Gornja granica odlaganja [h]", 2, 12, 8, step=2)
        sensitivity_clicked = st.form_submit_button("Izvrsi parametarsku analizu", type="primary", width="stretch")

    if sensitivity_clicked:
        rows = []
        shares = [value / 100 for value in range(0, max_share + 1, 10)]
        delays = [float(value) for value in range(1, max_delay + 1) if value in {1, 2, 4, 6, 8, 10, 12}]
        analysis_config = active_config.with_changes(days=sensitivity_days)
        analysis_external = ExternalProfiles(active_external.frame.iloc[: analysis_config.steps].copy())
        baseline_result = run_simulation(analysis_config, "Baseline", analysis_external)
        progress = st.progress(0)
        total = len(shares) * len(delays)
        done = 0
        for share in shares:
            for delay in delays:
                cfg = analysis_config.with_changes(flexible_share=share, max_delay_hours=delay)
                candidate = run_simulation(cfg, "Full Flex", analysis_external)
                comp = compare_summaries(baseline_result.summary, candidate.summary)
                rows.append(
                    {
                        "Fleksibilni poslovi [%]": int(share * 100),
                        "Max odlaganje [h]": delay,
                        "Usteda cene [%]": comp["cost_saving_pct"],
                        "Smanjenje peak-a [%]": comp["peak_grid_reduction_pct"],
                        "Prosecno kasnjenje [h]": candidate.summary["avg_start_delay_h"],
                        "Prekrseni rokovi [%]": candidate.summary["deadline_violation_pct"],
                    }
                )
                done += 1
                progress.progress(done / total)
        st.session_state["sensitivity"] = pd.DataFrame(rows)
        progress.empty()

    if "sensitivity" not in st.session_state:
        notice("Za aktivnu konfiguraciju jos nije izvrsena parametarska analiza.")
        return

    sensitivity = st.session_state["sensitivity"]
    section("Matrice odziva", "Svaka celija predstavlja zaseban Full Flex eksperiment u odnosu na isti baseline proracun.")
    left, right = st.columns(2)
    with left:
        pivot = sensitivity.pivot(index="Max odlaganje [h]", columns="Fleksibilni poslovi [%]", values="Usteda cene [%]")
        heat = px.imshow(pivot, text_auto=".1f", aspect="auto", title="Odziv / usteda cene [%]", color_continuous_scale=[[0, "#f4f5f1"], [1, PALETTE["green"]]])
        heat.update_xaxes(title="Fleksibilni poslovi [%]")
        heat.update_yaxes(title="Max odlaganje [h]")
        st.plotly_chart(style_figure(heat, 450, legend=False), width="stretch", config=PLOT_CONFIG)
    with right:
        deadline_pivot = sensitivity.pivot(index="Max odlaganje [h]", columns="Fleksibilni poslovi [%]", values="Prekrseni rokovi [%]")
        deadline_heat = px.imshow(deadline_pivot, text_auto=".1f", aspect="auto", title="Odziv / prekrseni rokovi [%]", color_continuous_scale=[[0, "#f4f5f1"], [1, PALETTE["red"]]])
        deadline_heat.update_xaxes(title="Fleksibilni poslovi [%]")
        deadline_heat.update_yaxes(title="Max odlaganje [h]")
        st.plotly_chart(style_figure(deadline_heat, 450, legend=False), width="stretch", config=PLOT_CONFIG)

    section("Eksperimentalna tabela", "Numericki rezultati svih kombinacija parametara iz prikazanih matrica odziva.")
    st.dataframe(sensitivity.style.format(precision=2), width="stretch", hide_index=True)
    st.download_button("Analiza osetljivosti / CSV", sensitivity.to_csv(index=False).encode("utf-8"), "sensitivity_analysis.csv", "text/csv")