from simulator.config import SimulationConfig
from simulator.profiles import generate_external_profiles, generate_jobs


def test_profiles_are_reproducible():
    config = SimulationConfig(days=2, jobs_per_day=10, seed=7)
    a = generate_external_profiles(config).frame
    b = generate_external_profiles(config).frame
    assert a.equals(b)


def test_jobs_fit_cluster():
    config = SimulationConfig(days=1, num_gpus=32, avg_gpus_per_job=12, jobs_per_day=20, seed=9)
    jobs = generate_jobs(config)
    assert jobs
    assert max(job.gpu_count for job in jobs) <= config.num_gpus
    assert all(job.deadline_step >= job.arrival_step for job in jobs)
