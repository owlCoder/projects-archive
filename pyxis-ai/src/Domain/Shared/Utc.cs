namespace Pyxis.Domain;

public static class Utc
{
    public static void Require(DateTimeOffset time)
    {
        if (time.Offset != TimeSpan.Zero)
            throw new RuleViolation(ErrorCodes.UtcRequired, "Use an explicit UTC timestamp.");
    }
}
