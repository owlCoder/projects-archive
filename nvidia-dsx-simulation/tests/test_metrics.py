from simulator.config import SimulationConfig
from simulator.engine import run_simulation
from simulator.metrics import compare_summaries
from simulator.profiles import generate_external_profiles


def test_summary_is_consistent():
    config = SimulationConfig(days=1, jobs_per_day=15, num_gpus=48)
    profiles = generate_external_profiles(config)
    result = run_simulation(config, "Baseline", profiles)
    summary = result.summary
    assert summary["cost_eur"] >= 0
    assert summary["grid_energy_kwh"] >= 0
    assert 0 <= summary["renewable_share_pct"] <= 100
    assert 0 <= summary["completion_pct"] <= 100


def test_comparison_keys():
    config = SimulationConfig(days=1, jobs_per_day=25, num_gpus=64)
    profiles = generate_external_profiles(config)
    baseline = run_simulation(config, "Baseline", profiles)
    full = run_simulation(config, "Full Flex", profiles)
    comparison = compare_summaries(baseline.summary, full.summary)
    assert "cost_saving_pct" in comparison
    assert "peak_grid_reduction_pct" in comparison
