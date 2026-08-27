from __future__ import annotations

from simulator.config import SimulationConfig
from simulator.engine import SimulationResult
from simulator.profiles import ExternalProfiles
from .analysis import render_analysis
from .comparison import render_comparison
from .configuration import render_configuration
from .energy import render_energy
from .jobs import render_jobs
from .inspector import render_inspector
from .method import render_method
from .overview import render_overview
from .report import render_report

def render_main_page(
    navigation: str,
    results: dict[str, SimulationResult],
    active_config: SimulationConfig,
    active_external: ExternalProfiles,
    comparison: dict[str, float],
    scenario_label: str,
) -> None:
    if navigation == "Pregled":
        render_overview(results, active_config, active_external, comparison)
    elif navigation == "Konfiguracija":
        render_configuration(active_config, active_external)
    elif navigation == "Poslovi":
        render_jobs(results["Full Flex"])
    elif navigation == "Inspektor":
        render_inspector(results, active_config)
    elif navigation == "Energetika":
        render_energy(results["Baseline"], results["Full Flex"], active_external, comparison)
    elif navigation == "Poređenje":
        render_comparison(results, comparison)
    elif navigation == "Analiza":
        render_analysis(active_config, active_external)
    elif navigation == "Izveštaj":
        render_report(results, active_config, comparison, scenario_label)
    else:
        render_method()
