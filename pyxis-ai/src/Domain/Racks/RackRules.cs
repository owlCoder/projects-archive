namespace Pyxis.Domain.Racks;

public static class RackRules
{
    private const int SuggestionLimit = 3;
    private const string SuggestionReason = "Lower centre of mass; all U, reservation, status and weight checks passed.";

    public static void CheckWeight(decimal? limit, IEnumerable<decimal?> existing, decimal? incoming)
    {
        if (incoming < 0)
            throw new RuleViolation(ErrorCodes.AssetWeightInvalid, "Mass cannot be negative.");
        if (!limit.HasValue)
            return;
        var weights = existing.ToArray();
        if (!incoming.HasValue || weights.Any(x => !x.HasValue))
            throw new RuleViolation(ErrorCodes.AssetWeightUnknown, "Mass is required in a rack with a weight limit.");
        if (weights.Sum(x => x!.Value) + incoming.Value > limit.Value)
            throw new RuleViolation(ErrorCodes.WeightLimitExceeded, "Rack weight limit exceeded.", RuleKind.Conflict);
    }

    // Heuristic: prefer the free position that keeps the rack's centre of mass lowest.
    public static IReadOnlyList<RankedPosition> RankPositions(
        int rackHeightU, int assetHeightU, decimal assetWeightKg,
        IReadOnlyList<(int StartU, int HeightU)> blocked, IReadOnlyList<RackLoad> loads)
    {
        var existingMass = loads.Sum(x => x.WeightKg);
        var existingMoment = loads.Sum(x => x.WeightKg * x.CentreU);
        var mass = existingMass + assetWeightKg;
        var result = new List<RankedPosition>();
        for (var startU = 1; startU <= rackHeightU - assetHeightU + 1; startU++)
        {
            var range = new URange(startU, assetHeightU, rackHeightU);
            if (blocked.Any(x => range.Overlaps(x.StartU, x.HeightU)))
                continue;
            var candidate = new RackLoad(startU, assetHeightU, assetWeightKg);
            var centre = mass > 0 ? (existingMoment + candidate.WeightKg * candidate.CentreU) / mass : startU;
            result.Add(new RankedPosition(startU, assetHeightU, centre, SuggestionReason));
        }
        return result.OrderBy(x => x.Score).ThenBy(x => x.StartU).Take(SuggestionLimit).ToArray();
    }
}
