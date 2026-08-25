from __future__ import annotations

from dataclasses import dataclass
from enum import IntEnum


class Priority(IntEnum):
    LOW = 1
    MEDIUM = 2
    HIGH = 3


@dataclass
class Job:
    id: int
    arrival_step: int
    gpu_count: int
    duration_steps: float
    priority: Priority
    flexible: bool
    deadline_step: int
    utilization: float
    remaining_work: float
    started_step: int | None = None
    completed_step: int | None = None
    service_steps: int = 0
    queued_steps: int = 0
    performance_sum: float = 0.0

    @property
    def completed(self) -> bool:
        return self.completed_step is not None


@dataclass(frozen=True)
class EnvironmentPoint:
    price_eur_mwh: float
    renewable_kw: float
    grid_limit_kw: float
    grid_event: bool


@dataclass(frozen=True)
class StepDecision:
    selected_job_ids: tuple[int, ...]
    cap_ratio: float
