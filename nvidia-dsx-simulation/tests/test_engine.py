from simulator.config import SimulationConfig
from simulator.engine import run_simulation
from simulator.profiles import generate_external_profiles


def test_simulation_has_expected_length_and_bounds():
    config = SimulationConfig(days=1, jobs_per_day=20, num_gpus=64)
    profiles = generate_external_profiles(config)
    result = run_simulation(config, "Full Flex", profiles)
    assert len(result.timeseries) == config.steps
    assert result.timeseries["active_gpus"].max() <= config.num_gpus
    assert result.timeseries["grid_power_kw"].min() >= 0
    assert result.timeseries["cap_ratio"].between(config.min_power_cap_ratio, 1.0).all()


def test_grid_event_full_flex_does_not_raise_peak():
    config = SimulationConfig(
        days=2,
        jobs_per_day=70,
        num_gpus=128,
        avg_gpus_per_job=18,
        flexible_share=0.65,
        grid_event_enabled=True,
        grid_event_reduction_pct=40,
        base_grid_limit_kw=100,
        renewable_capacity_kw=20,
        seed=12,
    )
    profiles = generate_external_profiles(config)
    baseline = run_simulation(config, "Baseline", profiles)
    full = run_simulation(config, "Full Flex", profiles)
    assert full.summary["peak_grid_kw"] <= baseline.summary["peak_grid_kw"] + 1e-6
