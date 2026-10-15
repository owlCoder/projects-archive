namespace Pyxis.Domain.Racks;

public readonly record struct TimeWindow
{
    public TimeWindow(DateTimeOffset fromUtc, DateTimeOffset untilUtc)
    {
        Utc.Require(fromUtc);
        Utc.Require(untilUtc);
        // PostgreSQL timestamps have microsecond precision; canonicalize before validation and retries.
        fromUtc = new DateTimeOffset(fromUtc.Ticks - fromUtc.Ticks % 10, TimeSpan.Zero);
        untilUtc = new DateTimeOffset(untilUtc.Ticks - untilUtc.Ticks % 10, TimeSpan.Zero);
        if (untilUtc <= fromUtc)
            throw new RuleViolation(ErrorCodes.ReservationWindowInvalid, "Until must be after From.");
        FromUtc = fromUtc;
        UntilUtc = untilUtc;
    }

    public DateTimeOffset FromUtc { get; }
    public DateTimeOffset UntilUtc { get; }
    public bool Overlaps(TimeWindow other) => FromUtc < other.UntilUtc && other.FromUtc < UntilUtc;
    public bool Contains(DateTimeOffset atUtc) => FromUtc <= atUtc && atUtc < UntilUtc;
}
