from __future__ import annotations

import math

from simulator.engine import run_simulation
from simulator.metrics import compare_summaries
from simulator.profiles import generate_external_profiles
from simulator.scenarios import SCENARIOS, scenario_config


def check_result(result, config):
    frame = result.timeseries
    assert len(frame) == config.steps
    assert not frame.isna().any().any()
    assert frame["active_gpus"].max() <= config.num_gpus
    assert frame["grid_power_kw"].min() >= 0
    assert frame["cap_ratio"].between(config.min_power_cap_ratio, 1.0).all()
    assert all(math.isfinite(float(value)) for value in result.summary.values())


def main():
    print("DSX Flex Simulator validation")
    for name in SCENARIOS:
        config = scenario_config(name)
        profiles = generate_external_profiles(config)
        baseline = run_simulation(config, "Baseline", profiles)
        workload = run_simulation(config, "Workload Flex", profiles)
        full = run_simulation(config, "Full Flex", profiles)
        check_result(baseline, config)
        check_result(workload, config)
        check_result(full, config)
        assert baseline.summary["avg_performance_loss_pct"] == 0
        assert full.summary["grid_event_compliance_pct"] + 1e-9 >= baseline.summary["grid_event_compliance_pct"]
        comparison = compare_summaries(baseline.summary, full.summary)
        print(
            f"{name}: cost={comparison['cost_saving_pct']:.2f}% "
            f"peak={comparison['peak_grid_reduction_pct']:.2f}% "
            f"grid={full.summary['grid_event_compliance_pct']:.1f}% "
            f"deadline={full.summary['deadline_violation_pct']:.1f}%"
        )
    print("Status: OK")


if __name__ == "__main__":
    main()
