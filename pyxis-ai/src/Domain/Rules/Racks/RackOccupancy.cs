namespace Pyxis.Domain.Racks;

// Everything that claims space or weight in one rack, loaded inside the caller's critical section.
public sealed class RackOccupancy(Rack rack, IReadOnlyList<RackPlacement> placements, IReadOnlyList<RackReservation> reservations)
{
    public void RequireFreeForReservation(URange range, TimeWindow window)
    {
        RequireNoPlacement(range, movingPlacementId: null);
        if (reservations.Any(x => x.IsConfirmed && x.Overlaps(range) && x.Window().Overlaps(window)))
            throw new RuleViolation(ErrorCodes.ReservationConflict, "A reservation overlaps in U and time.", RuleKind.Conflict);
    }

    // A placement has no end date, so any reservation that has not yet expired blocks it.
    public void RequireFreeForPlacement(URange range, DateTimeOffset now, Guid? movingPlacementId = null, Guid? fulfilledReservationId = null)
    {
        RequireNoPlacement(range, movingPlacementId);
        if (reservations.Any(x => x.Id != fulfilledReservationId && x.IsPending(now) && x.Overlaps(range)))
        {
            throw new RuleViolation(
                ErrorCodes.ReservationConflict, "Current or future reservations block this permanent placement.", RuleKind.Conflict);
        }
    }

    public void RequireWeightCapacity(decimal? incomingKg, Guid? movingPlacementId = null) =>
        RackRules.CheckWeight(rack.WeightLimitKg, placements.Where(x => x.Id != movingPlacementId).Select(x => x.WeightKg), incomingKg);

    // Shrinking a rack or lowering its limit must not strand what is already installed or promised.
    public void RequireResizable(int heightU, decimal? weightLimitKg, DateTimeOffset now)
    {
        foreach (var placement in placements)
            _ = new URange(placement.StartU, placement.HeightU, heightU);
        foreach (var reservation in reservations.Where(x => x.IsPending(now)))
            _ = new URange(reservation.StartU, reservation.HeightU, heightU);
        RackRules.CheckWeight(weightLimitKg, placements.Select(x => x.WeightKg), 0);
    }

    public bool HasUnknownWeight => placements.Any(x => !x.WeightKg.HasValue);

    public IReadOnlyList<RankedPosition> RankPositions(int assetHeightU, decimal assetWeightKg, DateTimeOffset now)
    {
        var blocked = placements.Select(x => (x.StartU, x.HeightU))
            .Concat(reservations.Where(x => x.IsPending(now)).Select(x => (x.StartU, x.HeightU)))
            .ToArray();
        var loads = placements.Select(x => new RackLoad(x.StartU, x.HeightU, x.WeightKg ?? 0)).ToArray();
        return RackRules.RankPositions(rack.HeightU, assetHeightU, assetWeightKg, blocked, loads);
    }

    private void RequireNoPlacement(URange range, Guid? movingPlacementId)
    {
        if (placements.Any(x => x.Id != movingPlacementId && x.Overlaps(range)))
            throw new RuleViolation(ErrorCodes.RackPositionOccupied, "Installed equipment occupies this position.", RuleKind.Conflict);
    }
}
