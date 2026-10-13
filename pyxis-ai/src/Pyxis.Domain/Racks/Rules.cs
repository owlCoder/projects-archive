namespace Pyxis.Domain.Racks;

public readonly record struct URange
{
    public URange(int startU, int heightU, int rackHeightU)
    {
        if (startU < 1 || heightU < 1 || startU > rackHeightU || heightU > rackHeightU - startU + 1)
            throw new RuleViolation("U_RANGE_INVALID", "U range must fit the rack; U1 is at the bottom.");
        StartU = startU;
        HeightU = heightU;
    }
    public int StartU
    {
        get;
    }
    public int HeightU
    {
        get;
    }
    public int EndU => StartU + HeightU - 1;
    public bool Overlaps(URange other) => StartU <= other.EndU && other.StartU <= EndU;
}
public readonly record struct TimeWindow
{
    public TimeWindow(DateTimeOffset fromUtc, DateTimeOffset untilUtc)
    {
        Text.Utc(fromUtc);
        Text.Utc(untilUtc);
        // PostgreSQL timestamps have microsecond precision; canonicalize before validation and retries.
        fromUtc = new DateTimeOffset(fromUtc.Ticks - fromUtc.Ticks % 10, TimeSpan.Zero);
        untilUtc = new DateTimeOffset(untilUtc.Ticks - untilUtc.Ticks % 10, TimeSpan.Zero);
        if (untilUtc <= fromUtc)
            throw new RuleViolation("RESERVATION_WINDOW_INVALID", "Until must be after From.");
        FromUtc = fromUtc;
        UntilUtc = untilUtc;
    }
    public DateTimeOffset FromUtc
    {
        get;
    }
    public DateTimeOffset UntilUtc
    {
        get;
    }
    public bool Overlaps(TimeWindow other) => FromUtc < other.UntilUtc && other.FromUtc < UntilUtc;
    public bool Contains(DateTimeOffset atUtc) => FromUtc <= atUtc && atUtc < UntilUtc;
}
public sealed record RankedPosition(int StartU, int HeightU, decimal Score, string Reason);
public static class RackRules
{
    public static void CheckWeight(decimal? limit, IEnumerable<decimal?> existing, decimal? incoming)
    {
        if (incoming < 0)
            throw new RuleViolation("ASSET_WEIGHT_INVALID", "Mass cannot be negative.");
        if (!limit.HasValue)
            return;
        var weights = existing.ToArray();
        if (!incoming.HasValue || weights.Any(x => !x.HasValue))
            throw new RuleViolation("ASSET_WEIGHT_UNKNOWN", "Mass is required in a rack with a weight limit.");
        if (weights.Sum(x => x!.Value) + incoming.Value > limit.Value)
            throw new RuleViolation("WEIGHT_LIMIT_EXCEEDED", "Rack weight limit exceeded.", RuleKind.Conflict);
    }
    public static IReadOnlyList<RankedPosition> RankPositions(int height, int assetHeight, decimal assetWeight, IReadOnlyList<URange> blocked, IReadOnlyList<(URange Range, decimal Weight)> existing)
    {
        var result = new List<RankedPosition>();
        for (var u = 1; u <= height - assetHeight + 1; u++)
        {
            var range = new URange(u, assetHeight, height);
            if (blocked.Any(range.Overlaps))
                continue;
            var mass = existing.Sum(x => x.Weight) + assetWeight;
            var moment = existing.Sum(x => x.Weight * (x.Range.StartU + (x.Range.HeightU - 1) / 2m));
            var centre = mass > 0 ? (moment + assetWeight * (u + (assetHeight - 1) / 2m)) / mass : u;
            result.Add(new RankedPosition(u, assetHeight, centre, "Lower centre of mass; all U, reservation, status and weight checks passed."));
        }
        return result.OrderBy(x => x.Score).ThenBy(x => x.StartU).Take(3).ToArray();
    }
}
