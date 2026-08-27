from __future__ import annotations

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from ui import PLOT_CONFIG, section, status_panel, style_figure


EVENT_LABELS = {
    "GRID_EVENT_START": "Početak mrežnog događaja",
    "GRID_EVENT_END": "Kraj mrežnog događaja",
    "POWER_CAP_CHANGE": "Promena ograničenja GPU snage",
    "JOB_DELAY": "Odlaganje fleksibilnih poslova",
    "GRID_LIMIT_EXCEEDED": "Prekoračen mrežni limit",
    "GRID_COMPLIANCE_RESTORED": "Usklađenost sa mrežom vraćena",
    "HIGH_PRICE": "Visoka cena energije",
    "RENEWABLE_SURPLUS": "Višak raspoložive OIE snage",
}


def snapshot_at_step(result: SimulationResult, config: SimulationConfig, step: int) -> dict[str, object]:
    frame = result.timeseries.reset_index(drop=True)
    safe_step = max(0, min(int(step), len(frame) - 1))
    row = frame.iloc[safe_step]
    step_end_h = (safe_step + 1) * config.dt_hours
    jobs = result.jobs
    arrived = jobs[jobs["arrival_h"] <= step_end_h + 1e-9]
    unfinished = arrived[arrived["completed_h"].isna() | (arrived["completed_h"] > step_end_h)]
    deadlines = unfinished["deadline_h"].dropna()
    grid_limit = float(row["grid_limit_kw"])
    grid_power = float(row["grid_power_kw"])
    grid_utilization = 100 * grid_power / grid_limit if grid_limit > 0 else 0.0
    if grid_power > grid_limit + 1e-6:
        grid_status = "PREKORAČENJE"
    elif bool(row["grid_event"]):
        grid_status = "MREŽNI DOGAĐAJ"
    elif grid_utilization >= 90:
        grid_status = "UPOZORENJE"
    else:
        grid_status = "NORMALNO"
    return {
        "step": safe_step,
        "timestamp": pd.Timestamp(row["timestamp"]),
        "grid_limit_kw": grid_limit,
        "grid_power_kw": grid_power,
        "grid_utilization_pct": grid_utilization,
        "grid_event": bool(row["grid_event"]),
        "grid_status": grid_status,
        "num_gpus": config.num_gpus,
        "active_gpus": int(row["active_gpus"]),
        "gpu_utilization_pct": float(row["gpu_utilization_pct"]),
        "cap_ratio": float(row["cap_ratio"]),
        "dc_power_kw": float(row["dc_power_kw"]),
        "pue": config.pue,
        "active_jobs": int(row["running_jobs"]),
        "waiting_jobs": int(row["waiting_jobs"]),
        "deferred_jobs": int(row["deferred_flexible_jobs"]),
        "backlog_gpu_hours": float(row["backlog_gpu_hours"]),
        "completed_jobs": int((jobs["completed_h"].notna() & (jobs["completed_h"] <= step_end_h + 1e-9)).sum()),
        "nearest_deadline_h": float(deadlines.min()) if len(deadlines) else None,
        "price_eur_mwh": float(row["price_eur_mwh"]),
        "renewable_kw": float(row["renewable_kw"]),
        "renewable_used_kw": float(row["renewable_used_kw"]),
        "energy_step_kwh": grid_power * config.dt_hours,
        "cost_step_eur": grid_power * config.dt_hours / 1000 * float(row["price_eur_mwh"]),
        "controller_reaction": bool(row["controller_reaction"]),
    }


def _time_label(timestamp: pd.Timestamp, first_timestamp: pd.Timestamp) -> str:
    day = (timestamp.normalize() - first_timestamp.normalize()).days + 1
    return f"Dan {day} · {timestamp:%H:%M}"


def _event_frame(result: SimulationResult, step: int, dt_hours: float) -> pd.DataFrame:
    if result.events.empty:
        return result.events.copy()
    radius = max(1, int(round(6 / dt_hours)))
    events = result.events[result.events["step"].between(step - radius, step + radius)].copy()
    if events.empty:
        return events
    events["Događaj"] = events["category"].map(EVENT_LABELS).fillna(events["category"])
    events["Vreme"] = pd.to_datetime(events["timestamp"]).dt.strftime("%d.%m. %H:%M")
    events["Korak"] = events["step"].astype(int) + 1
    events["Vrednost"] = events["value"].map(lambda value: "" if pd.isna(value) else f"{value:.3f}")
    return events[["Vreme", "Korak", "Događaj", "message", "Vrednost"]].rename(columns={"message": "Opis"})


def _window_chart(results: dict[str, SimulationResult], selected_mode: str, modes: list[str], config: SimulationConfig, step: int) -> go.Figure:
    selected = results[selected_mode].timeseries.reset_index(drop=True)
    radius = max(1, int(round(6 / config.dt_hours)))
    start = max(0, step - radius)
    end = min(len(selected), step + radius + 1)
    window = selected.iloc[start:end]
    fig = go.Figure()
    colors = {"Baseline": "#7d8580", "Workload Flex": "#315f86", "Full Flex": "#2f6b2f"}
    for mode in modes:
        data = results[mode].timeseries.iloc[start:end]
        fig.add_trace(
            go.Scatter(
                x=data["timestamp"],
                y=data["grid_power_kw"],
                name=f"{mode} / mreža",
                line=dict(color=colors[mode], width=2.2 if mode == selected_mode else 1.5),
            )
        )
    fig.add_trace(
        go.Scatter(
            x=window["timestamp"],
            y=window["grid_limit_kw"],
            name="Limit mreže",
            line=dict(color="#a33d35", width=1.5, dash="dash"),
        )
    )
    fig.add_trace(
        go.Scatter(
            x=window["timestamp"],
            y=window["dc_power_kw"],
            name=f"{selected_mode} / data centar",
            line=dict(color="#18221d", width=1.4, dash="dot"),
        )
    )
    event_rows = window[window["grid_event"]]
    if len(event_rows):
        fig.add_vrect(
            x0=event_rows["timestamp"].iloc[0],
            x1=event_rows["timestamp"].iloc[-1] + pd.Timedelta(hours=config.dt_hours),
            fillcolor="#d9b35a",
            opacity=0.12,
            line_width=0,
            annotation_text="mrežni događaj",
            annotation_position="top left",
        )
    selected_timestamp = selected.iloc[step]["timestamp"]
    fig.add_vline(x=selected_timestamp, line_color="#18221d", line_width=1.4)
    fig.update_layout(title="Lokalni odziv sistema / ±6 h", hovermode="x unified")
    fig.update_xaxes(title="Simulisano vreme")
    fig.update_yaxes(title="Snaga [kW]")
    return fig


def render_inspector(results: dict[str, SimulationResult], active_config: SimulationConfig) -> None:
    section("Inspektor toka simulacije", "Pregled već izračunatog stanja sistema po simulacionim koracima, bez novog proračuna.")
    modes = ["Baseline", "Workload Flex", "Full Flex"]
    selected_mode = st.selectbox("Režim za inspekciju", modes, index=2, key="inspector_mode")
    compare_modes = st.checkbox("Poredi režime u istom trenutku", key="inspector_compare")
    result = results[selected_mode]
    steps = len(result.timeseries)
    event_steps = sorted(set(result.events["step"].astype(int))) if not result.events.empty else []
    st.session_state["inspector_step"] = min(max(int(st.session_state.get("inspector_step", 0)), 0), steps - 1)
    previous, next_event, _ = st.columns([1, 1, 3])
    with previous:
        if st.button("Prethodni događaj", width="stretch"):
            before = [event_step for event_step in event_steps if event_step < st.session_state["inspector_step"]]
            st.session_state["inspector_step"] = before[-1] if before else 0
    with next_event:
        if st.button("Sledeći događaj", width="stretch"):
            after = [event_step for event_step in event_steps if event_step > st.session_state["inspector_step"]]
            st.session_state["inspector_step"] = after[0] if after else steps - 1
    step = st.slider("Simulacioni korak", 0, steps - 1, key="inspector_step")
    st.caption(f"Korak {step + 1} / {steps}")
    snapshot = snapshot_at_step(result, active_config, step)
    first_timestamp = pd.Timestamp(result.timeseries["timestamp"].iloc[0])
    st.markdown(f"**SIMULACIONO VREME**  \n{_time_label(snapshot['timestamp'], first_timestamp)} · korak {step + 1} / {steps}")

    section("Snapshot stanja", f"Detaljno stanje režima {selected_mode} u izabranom trenutku.")
    left, right = st.columns(2)
    with left:
        status_panel(
            "Mreža",
            "Trenutni odnos potrošnje i raspoloživog mrežnog limita.",
            [
                ("Limit mreže", f"{snapshot['grid_limit_kw']:.1f} kW"),
                ("Snaga iz mreže", f"{snapshot['grid_power_kw']:.1f} kW"),
                ("Iskorišćenje limita", f"{snapshot['grid_utilization_pct']:.1f}%"),
                ("Mrežni događaj", "AKTIVAN" if snapshot["grid_event"] else "NEMA"),
                ("Status", str(snapshot["grid_status"])),
            ],
        )
        status_panel(
            "Opterećenje AI poslova",
            "Stanje reda poslova i napredak izvršavanja u izabranom koraku.",
            [
                ("Aktivni poslovi", str(snapshot["active_jobs"])),
                ("Poslovi u čekanju", str(snapshot["waiting_jobs"])),
                ("Odloženi fleksibilni poslovi", str(snapshot["deferred_jobs"])),
                ("Završeni poslovi", str(snapshot["completed_jobs"])),
                ("Backlog", f"{snapshot['backlog_gpu_hours']:.2f} GPU h"),
                ("Najbliži rok", f"{snapshot['nearest_deadline_h']:.2f} h" if snapshot["nearest_deadline_h"] is not None else "Nema aktivnog roka"),
            ],
        )
    with right:
        status_panel(
            "GPU klaster",
            "Izmerena aktivnost klastera i snaga data centra.",
            [
                ("GPU uređaji", str(snapshot["num_gpus"])),
                ("Aktivni GPU", str(snapshot["active_gpus"])),
                ("Iskorišćenje GPU-a", f"{snapshot['gpu_utilization_pct']:.1f}%"),
                ("Ograničenje GPU snage", f"{snapshot['cap_ratio'] * 100:.1f}%"),
                ("Snaga data centra", f"{snapshot['dc_power_kw']:.1f} kW"),
                ("PUE", f"{snapshot['pue']:.2f}"),
            ],
        )
        status_panel(
            "Energija i kontrola",
            "Energetski signal i odluka kontrolera za izabrani korak.",
            [
                ("Cena energije", f"{snapshot['price_eur_mwh']:.1f} EUR/MWh"),
                ("Raspoloživa OIE", f"{snapshot['renewable_kw']:.1f} kW"),
                ("Iskorišćena OIE", f"{snapshot['renewable_used_kw']:.1f} kW"),
                ("Energija koraka", f"{snapshot['energy_step_kwh']:.3f} kWh"),
                ("Trošak koraka", f"{snapshot['cost_step_eur']:.4f} EUR"),
                ("Reakcija kontrolera", "DA" if snapshot["controller_reaction"] else "NE"),
            ],
        )

    if compare_modes:
        section("Poređenje režima", "Isti simulacioni korak prikazan za sva tri kontrolna režima.")
        rows = []
        for mode in modes:
            item = snapshot_at_step(results[mode], active_config, step)
            rows.append(
                {
                    "Režim": mode,
                    "Snaga iz mreže [kW]": item["grid_power_kw"],
                    "Snaga data centra [kW]": item["dc_power_kw"],
                    "Ograničenje GPU snage [%]": item["cap_ratio"] * 100,
                    "Backlog [GPU h]": item["backlog_gpu_hours"],
                    "Iskorišćenje GPU-a [%]": item["gpu_utilization_pct"],
                    "Trošak koraka [EUR]": item["cost_step_eur"],
                }
            )
        st.dataframe(pd.DataFrame(rows).style.format(precision=2), width="stretch", hide_index=True)

    section("Događaji oko izabranog trenutka", "Prikazuju se samo promene stanja koje je engine zabeležio tokom simulacije.")
    event_view = _event_frame(result, step, active_config.dt_hours)
    if event_view.empty:
        st.info("Nema zabeleženih događaja u okolini izabranog koraka.")
    else:
        st.dataframe(event_view, width="stretch", hide_index=True)

    section("Grafički odziv", "Lokalni prikaz snage oko izabranog koraka; vertikalna linija označava trenutni timestep.")
    chart_modes = modes if compare_modes else [selected_mode]
    st.plotly_chart(style_figure(_window_chart(results, selected_mode, chart_modes, active_config, step), 480), width="stretch", config=PLOT_CONFIG)
