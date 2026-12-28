import numpy as np
import pytest

from simulator.config import SimulationConfig
from simulator.profiles import generate_public_external_profiles


def test_public_profile_has_realistic_public_input_shape():
    config = SimulationConfig(days=14, step_minutes=15, renewable_source="Solar", renewable_capacity_kw=35)
    frame = generate_public_external_profiles(config).frame

    assert len(frame) == 1344
    assert frame["price_eur_mwh"].nunique() > 100
    assert frame["renewable_kw"].max() == pytest.approx(35.0)
    assert frame["renewable_kw"].min() == pytest.approx(0.0)
    assert np.isfinite(frame[["price_eur_mwh", "renewable_kw"]].to_numpy()).all()


def test_public_profile_resamples_to_hourly():
    config = SimulationConfig(days=2, step_minutes=60, renewable_source="Wind", renewable_capacity_kw=50)
    frame = generate_public_external_profiles(config).frame

    assert len(frame) == 48
    assert frame["renewable_kw"].between(0, 50).all()


def test_public_profile_rejects_horizon_longer_than_source():
    config = SimulationConfig(days=15)

    with pytest.raises(ValueError, match="pokriva četrnaest dana"):
        generate_public_external_profiles(config)
