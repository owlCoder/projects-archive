from simulator.config import SimulationConfig
from simulator.profiles import csv_template, read_external_csv


def test_csv_template_round_trip():
    config = SimulationConfig(days=1, step_minutes=60)
    content = csv_template(config)
    profile = read_external_csv(content, config)
    assert len(profile.frame) == config.steps
    assert profile.frame["grid_event"].dtype == bool


def test_false_string_is_parsed_as_false():
    config = SimulationConfig(days=1, step_minutes=60)
    lines = ["timestamp,price_eur_mwh,renewable_kw,grid_limit_kw,grid_event"]
    for hour in range(24):
        lines.append(f"2026-01-05 {hour:02d}:00:00,50,0,110,false")
    profile = read_external_csv("\n".join(lines).encode(), config)
    assert not profile.frame["grid_event"].any()
