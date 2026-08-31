# Javni istorijski profil

Profil `public_profile_at_2018-06-04_7d.csv` je izveden iz javnog skupa Open Power
System Data (OPSD), paket `time_series`, verzija `2020-10-06`:

- Source page: <https://data.open-power-system-data.org/time_series/2020-10-06>
- DOI: <https://doi.org/10.25832/time_series/2020-10-06>
- Primary source named by OPSD: ENTSO-E Transparency Platform
- Area: Austria (`AT`)
- Period: 2018-06-04 00:00 UTC – 2018-06-10 23:45 UTC
- Resolution: 15 minutes

## Fields

The bundled CSV keeps the public values needed by the simulator:

- `price_eur_mwh`: Austrian day-ahead price, EUR/MWh
- `solar_generation_mw`: actual Austrian solar generation, MW
- `wind_onshore_generation_mw`: actual Austrian onshore wind generation, MW

The simulator converts the public energy series to its internal schema as follows:

- The price is used directly.
- Solar and wind generation are normalized by the maximum value in the selected
  public week and scaled to `renewable_capacity_kw`. This preserves the measured
  temporal shape while adapting system-scale MW values to the hypothetical GPU
  cluster.
- `grid_limit_kw` and `grid_event` are generated from `SimulationConfig`. A
  public data-center connection limit is not available in this dataset, so it is
  intentionally kept as a documented simulation assumption.
- A simulation step larger than 15 minutes uses interval means. A smaller step
  uses time interpolation because the source resolution is 15 minutes.

The source package contains data from TSOs and power exchanges and should be
attributed according to the package documentation and the terms of the original
data providers.
