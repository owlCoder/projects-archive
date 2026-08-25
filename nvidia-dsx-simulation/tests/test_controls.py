from simulator.config import SimulationConfig
from simulator.engine import run_simulation
from simulator.profiles import generate_external_profiles


def test_workload_flex_matches_baseline_when_shifting_is_disabled():
    config = SimulationConfig(days=1, jobs_per_day=20, enable_workload_shifting=False, enable_power_capping=False)
    profiles = generate_external_profiles(config)
    baseline = run_simulation(config, "Baseline", profiles)
    workload = run_simulation(config, "Workload Flex", profiles)
    assert baseline.timeseries["grid_power_kw"].equals(workload.timeseries["grid_power_kw"])


def test_power_cap_stays_at_one_when_disabled():
    config = SimulationConfig(days=1, jobs_per_day=40, enable_power_capping=False)
    profiles = generate_external_profiles(config)
    full = run_simulation(config, "Full Flex", profiles)
    assert (full.timeseries["cap_ratio"] == 1.0).all()
