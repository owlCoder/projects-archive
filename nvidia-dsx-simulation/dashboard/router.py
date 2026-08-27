from __future__ import annotations

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.profiles import ExternalProfiles
from .experiment import render_experiment
from .method import render_method
from .results import render_results

def render_main_page(
    navigation: str,
    results: dict[str, SimulationResult] | None,
    active_config: SimulationConfig,
    active_external: ExternalProfiles | None,
    comparison: dict[str, float] | None,
    scenario_label: str,
) -> None:
    if navigation == "Eksperiment":
        render_experiment(active_config, active_config if results else None)
    elif navigation == "Rezultati":
        render_results(results, active_external, comparison)
    else:
        render_method()
