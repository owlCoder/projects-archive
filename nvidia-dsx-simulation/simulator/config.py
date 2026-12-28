from __future__ import annotations

from dataclasses import dataclass, replace


@dataclass(frozen=True)
class SimulationConfig:
    days: int = 7
    step_minutes: int = 15
    seed: int = 42
    num_gpus: int = 128
    gpu_max_power_kw: float = 0.7
    gpu_idle_power_kw: float = 0.08
    pue: float = 1.2
    jobs_per_day: int = 45
    avg_gpus_per_job: int = 12
    avg_duration_hours: float = 2.5
    flexible_share: float = 0.3
    high_priority_share: float = 0.25
    max_delay_hours: float = 12.0
    base_grid_limit_kw: float = 110.0
    grid_event_enabled: bool = True
    grid_event_start_hour: int = 17
    grid_event_duration_hours: float = 2.0
    grid_event_reduction_pct: float = 25.0
    renewable_source: str = "Solar"
    renewable_capacity_kw: float = 35.0
    price_profile: str = "Time-of-use"
    constant_price_eur_mwh: float = 75.0
    high_price_threshold_eur_mwh: float = 90.0
    enable_workload_shifting: bool = True
    enable_power_capping: bool = True
    renewable_aware: bool = True
    grid_response: bool = True
    peak_shaving_target_ratio: float = 0.60
    min_power_cap_ratio: float = 0.6
    performance_penalty_alpha: float = 1.2
    priority_weight: float = 55.0
    deadline_weight: float = 90.0
    renewable_weight: float = 18.0
    price_weight: float = 25.0

    @property
    def steps(self) -> int:
        return int(self.days * 24 * 60 / self.step_minutes)

    @property
    def dt_hours(self) -> float:
        return self.step_minutes / 60.0

    def with_changes(self, **changes: object) -> "SimulationConfig":
        return replace(self, **changes)

    def validate(self) -> None:
        if self.days < 1 or self.days > 31:
            raise ValueError("Broj dana mora biti izmedju 1 i 31.")
        if self.step_minutes not in {5, 10, 15, 30, 60}:
            raise ValueError("Korak simulacije nije podrzan.")
        if self.num_gpus < 1:
            raise ValueError("Broj GPU uredjaja mora biti pozitivan.")
        if not 0 < self.gpu_idle_power_kw < self.gpu_max_power_kw:
            raise ValueError("GPU snage nisu validne.")
        if self.pue < 1.0:
            raise ValueError("PUE ne moze biti manji od 1.")
        if self.jobs_per_day < 1:
            raise ValueError("Broj poslova mora biti pozitivan.")
        if self.avg_gpus_per_job < 1 or self.avg_gpus_per_job > self.num_gpus:
            raise ValueError("Prosecan broj GPU po poslu mora biti u granicama klastera.")
        if self.avg_duration_hours <= 0:
            raise ValueError("Prosecno trajanje posla mora biti pozitivno.")
        if not 0 <= self.flexible_share <= 1:
            raise ValueError("Udeo fleksibilnih poslova mora biti izmedju 0 i 1.")
        if not 0 <= self.high_priority_share <= 1:
            raise ValueError("Udeo prioritetnih poslova mora biti izmedju 0 i 1.")
        if self.max_delay_hours < 0:
            raise ValueError("Maksimalno odlaganje ne moze biti negativno.")
        if self.base_grid_limit_kw <= 0:
            raise ValueError("Mrezni limit mora biti pozitivan.")
        if not 0 <= self.grid_event_start_hour <= 23:
            raise ValueError("Pocetak grid dogadjaja mora biti izmedju 0 i 23 h.")
        if not 0 < self.grid_event_duration_hours <= 24:
            raise ValueError("Trajanje grid dogadjaja mora biti izmedju 0 i 24 h.")
        if not 0 <= self.grid_event_reduction_pct < 100:
            raise ValueError("Redukcija mreznog limita nije validna.")
        if self.renewable_capacity_kw < 0:
            raise ValueError("Kapacitet obnovljivih izvora ne moze biti negativan.")
        if self.renewable_source not in {"None", "Solar", "Wind", "Solar + Wind"}:
            raise ValueError("Izabran je nepoznat obnovljivi izvor.")
        if self.price_profile not in {"Time-of-use", "Synthetic market", "Constant"}:
            raise ValueError("Izabran je nepoznat profil cene.")
        if self.constant_price_eur_mwh < 0:
            raise ValueError("Konstantna cena energije ne moze biti negativna.")
        if self.high_price_threshold_eur_mwh <= 0:
            raise ValueError("Prag visoke cene mora biti pozitivan.")
        if not 0.5 <= self.peak_shaving_target_ratio <= 1.0:
            raise ValueError("Ciljani peak nije validan.")
        if not 0.3 <= self.min_power_cap_ratio <= 1.0:
            raise ValueError("Minimalni GPU power cap nije validan.")
        if self.performance_penalty_alpha < 0:
            raise ValueError("Performance penalty alpha ne moze biti negativan.")
        if min(self.priority_weight, self.deadline_weight, self.renewable_weight, self.price_weight) < 0:
            raise ValueError("Tezine schedulera ne mogu biti negativne.")
