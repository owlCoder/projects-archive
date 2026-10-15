namespace Pyxis.Domain.Spaces;

public sealed record EnvironmentLimits
{
    public EnvironmentLimits(decimal? temperatureMinC, decimal? temperatureMaxC, decimal? humidityMinPct, decimal? humidityMaxPct)
    {
        ValidatePair(temperatureMinC, temperatureMaxC, -40, 85);
        ValidatePair(humidityMinPct, humidityMaxPct, 0, 100);
        TemperatureMinC = temperatureMinC;
        TemperatureMaxC = temperatureMaxC;
        HumidityMinPct = humidityMinPct;
        HumidityMaxPct = humidityMaxPct;
    }

    public decimal? TemperatureMinC { get; }
    public decimal? TemperatureMaxC { get; }
    public decimal? HumidityMinPct { get; }
    public decimal? HumidityMaxPct { get; }

    private static void ValidatePair(decimal? min, decimal? max, decimal lower, decimal upper)
    {
        if (min.HasValue != max.HasValue || min < lower || max > upper || min > max)
            throw new RuleViolation(ErrorCodes.ZoneEnvironmentInvalid, "Define both limits within the supported range, with minimum ≤ maximum.");
    }
}
