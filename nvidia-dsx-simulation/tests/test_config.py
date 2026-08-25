import pytest

from simulator.config import SimulationConfig


def test_invalid_average_gpu_count_is_rejected():
    with pytest.raises(ValueError):
        SimulationConfig(num_gpus=16, avg_gpus_per_job=32).validate()


def test_invalid_grid_event_time_is_rejected():
    with pytest.raises(ValueError):
        SimulationConfig(grid_event_start_hour=24).validate()


def test_invalid_profile_name_is_rejected():
    with pytest.raises(ValueError):
        SimulationConfig(price_profile="Other").validate()


def test_negative_scheduler_weight_is_rejected():
    with pytest.raises(ValueError):
        SimulationConfig(price_weight=-1).validate()
