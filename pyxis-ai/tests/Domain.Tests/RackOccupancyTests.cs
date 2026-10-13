using NUnit.Framework;
using Pyxis.Domain;
using Pyxis.Domain.Racks;

namespace Pyxis.Domain.Tests;

public class RackOccupancyTests
{
    private const int RackHeightU = 42;
    private static readonly DateTimeOffset Now = DateTimeOffset.Parse("2026-10-13T10:00:00Z");
    private static readonly Rack Rack = new(Guid.NewGuid(), "R1", "Rack", RackHeightU, 800);

    [Test]
    public void ReservationsMayShareUWhenTheirWindowsOnlyTouch()
    {
        var occupancy = Occupancy(reservations: [Reservation(11, 4, Now, Now.AddHours(1))]);

        Assert.DoesNotThrow(() => occupancy.RequireFreeForReservation(Range(11, 4), new TimeWindow(Now.AddHours(1), Now.AddHours(2))));
        var conflict = Assert.Throws<RuleViolation>(() =>
            occupancy.RequireFreeForReservation(Range(13, 4), new TimeWindow(Now.AddMinutes(59), Now.AddHours(2))));
        Assert.That(conflict!.Code, Is.EqualTo(ErrorCodes.ReservationConflict));
    }

    [Test]
    public void InstalledEquipmentBlocksAReservationAtAnyTime()
    {
        var occupancy = Occupancy(placements: [Placement(11, 4, 120)]);

        var conflict = Assert.Throws<RuleViolation>(() =>
            occupancy.RequireFreeForReservation(Range(14, 2), new TimeWindow(Now.AddDays(30), Now.AddDays(31))));
        Assert.That(conflict!.Code, Is.EqualTo(ErrorCodes.RackPositionOccupied));
    }

    [Test]
    public void AFutureReservationBlocksAPermanentPlacementButAnExpiredOneDoesNot()
    {
        var future = Occupancy(reservations: [Reservation(11, 4, Now.AddDays(1), Now.AddDays(2))]);
        var expired = Occupancy(reservations: [Reservation(11, 4, Now.AddHours(-2), Now.AddHours(-1))]);

        Assert.Throws<RuleViolation>(() => future.RequireFreeForPlacement(Range(11, 4), Now));
        Assert.DoesNotThrow(() => expired.RequireFreeForPlacement(Range(11, 4), Now));
    }

    [Test]
    public void TheReservationBeingFulfilledDoesNotBlockItsOwnPlacement()
    {
        var reservation = Reservation(11, 4, Now.AddMinutes(-1), Now.AddHours(1));
        var occupancy = Occupancy(reservations: [reservation]);

        Assert.DoesNotThrow(() => occupancy.RequireFreeForPlacement(Range(11, 4), Now, fulfilledReservationId: reservation.Id));
    }

    [Test]
    public void AMovingPlacementIgnoresItsOwnPositionAndWeight()
    {
        var moving = Placement(11, 4, 700);
        var occupancy = Occupancy(placements: [moving]);

        Assert.DoesNotThrow(() => occupancy.RequireFreeForPlacement(Range(12, 4), Now, movingPlacementId: moving.Id));
        Assert.DoesNotThrow(() => occupancy.RequireWeightCapacity(700, movingPlacementId: moving.Id));
        Assert.Throws<RuleViolation>(() => occupancy.RequireWeightCapacity(700));
    }

    [Test]
    public void ARackCannotShrinkBelowInstalledOrPromisedPositions()
    {
        var installed = Occupancy(placements: [Placement(39, 4, 120)]);
        var promised = Occupancy(reservations: [Reservation(39, 4, Now.AddDays(1), Now.AddDays(2))]);
        var expired = Occupancy(reservations: [Reservation(39, 4, Now.AddHours(-2), Now.AddHours(-1))]);

        Assert.Throws<RuleViolation>(() => installed.RequireResizable(41, 800, Now));
        Assert.Throws<RuleViolation>(() => promised.RequireResizable(41, 800, Now));
        Assert.DoesNotThrow(() => expired.RequireResizable(41, 800, Now));
    }

    [Test]
    public void AWeightLimitCannotDropBelowTheInstalledLoad()
    {
        var occupancy = Occupancy(placements: [Placement(1, 4, 500)]);

        var violation = Assert.Throws<RuleViolation>(() => occupancy.RequireResizable(RackHeightU, 499, Now));
        Assert.That(violation!.Code, Is.EqualTo(ErrorCodes.WeightLimitExceeded));
    }

    [Test]
    public void SuggestionsSkipOccupiedAndPendingPositions()
    {
        var occupancy = Occupancy(
            placements: [Placement(1, 4, 120)],
            reservations: [Reservation(5, 4, Now.AddDays(1), Now.AddDays(2))]);

        var ranked = occupancy.RankPositions(assetHeightU: 2, assetWeightKg: 60, Now);

        Assert.That(ranked[0].StartU, Is.EqualTo(9));
    }

    private static RackOccupancy Occupancy(RackPlacement[]? placements = null, RackReservation[]? reservations = null) =>
        new(Rack, placements ?? [], reservations ?? []);

    private static URange Range(int startU, int heightU) => new(startU, heightU, RackHeightU);

    private static RackPlacement Placement(int startU, int heightU, decimal weightKg) =>
        new(Rack.Id, Guid.NewGuid(), Range(startU, heightU), weightKg, null, Now);

    private static RackReservation Reservation(int startU, int heightU, DateTimeOffset from, DateTimeOffset until) =>
        new(Rack.Id, Range(startU, heightU), new TimeWindow(from, until), Guid.NewGuid(), null, Guid.NewGuid().ToString());
}
