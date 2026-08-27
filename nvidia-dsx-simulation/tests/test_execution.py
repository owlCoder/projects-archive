from dashboard.common import config_fingerprint, run_all_timed
from simulator.config import SimulationConfig
from simulator.engine import run_simulation
from simulator.profiles import generate_external_profiles


def test_event_log_is_chronological_and_bounded():
    config = SimulationConfig(days=2, jobs_per_day=30, seed=7)
    result = run_simulation(config, "Full Flex", generate_external_profiles(config))
    assert result.events["step"].is_monotonic_increasing
    assert result.events["step"].between(0, config.steps - 1).all()


def test_grid_event_start_and_end_are_logged():
    config = SimulationConfig(days=2, jobs_per_day=20, grid_event_enabled=True)
    result = run_simulation(config, "Full Flex", generate_external_profiles(config))
    categories = set(result.events["category"])
    assert "GRID_EVENT_START" in categories
    assert "GRID_EVENT_END" in categories


def test_power_cap_events_stay_within_configured_bounds():
    config = SimulationConfig(days=2, jobs_per_day=70, avg_gpus_per_job=18, seed=12)
    result = run_simulation(config, "Full Flex", generate_external_profiles(config))
    cap_events = result.events[result.events["category"] == "POWER_CAP_CHANGE"]
    assert cap_events["value"].between(config.min_power_cap_ratio, 1.0).all()


def test_run_summary_matches_default_simulation():
    config = SimulationConfig()
    results, summary = run_all_timed(config, generate_external_profiles(config))
    assert summary["steps"] == config.steps
    assert summary["generated_jobs"] == config.jobs_per_day * config.days
    assert summary["modes"] == len(results) == 3
    assert summary["scheduler_decisions"] == config.steps * 3
    assert summary["execution_seconds"] >= 0


def test_control_modes_receive_the_same_workload_realization():
    config = SimulationConfig(days=1, jobs_per_day=30, seed=19)
    results, _ = run_all_timed(config, generate_external_profiles(config))
    identity_columns = ["job_id", "arrival_h", "gpus", "duration_h", "priority", "flexible", "deadline_h"]
    baseline = results["Baseline"].jobs[identity_columns]
    for mode in ("Workload Flex", "Full Flex"):
        assert baseline.equals(results[mode].jobs[identity_columns])


def test_configuration_fingerprint_changes_with_model_parameters():
    base = SimulationConfig(seed=42)
    same = SimulationConfig(seed=42)
    changed = SimulationConfig(seed=43)
    assert config_fingerprint(base) == config_fingerprint(same)
    assert config_fingerprint(base) != config_fingerprint(changed)
