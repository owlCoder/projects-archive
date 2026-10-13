using NUnit.Framework;
using Pyxis.Domain;
using Pyxis.Domain.Racks;
using Pyxis.Domain.Spaces;

namespace Pyxis.Domain.Tests;

public class RulesTests
{
    [TestCase("0")]
    [TestCase("standard")]
    [TestCase("Unknown")]
    public void EnumTransportAcceptsOnlyDeclaredNames(string value) => Assert.Throws<RuleViolation>(() => Text.EnumValue<Pyxis.Domain.Sites.Criticality>(value, "CRITICALITY_INVALID"));

    [Test]
    public void RejectedSiteUpdateDoesNotPartiallyMutateTheEntity()
    {
        var site = new Pyxis.Domain.Sites.Site("OLD", "Original", "Campus", Guid.NewGuid());
        Assert.Throws<RuleViolation>(() => site.Update("NEW", "Changed", " ", site.RegionId, 1));
        Assert.That(site.Code, Is.EqualTo("OLD"));
        Assert.That(site.Name, Is.EqualTo("Original"));
        Assert.That(site.Version, Is.EqualTo(1));
    }

    [Test]
    public void RejectedRoomAndZoneUpdatesPreserveAllOriginalValues()
    {
        var room = new Room(Guid.NewGuid(), "OLD", "Original");
        Assert.Throws<RuleViolation>(() => room.Update("NEW", " ", 1));
        Assert.That(room.Code, Is.EqualTo("OLD"));
        var zone = new Zone(room.Id, "Z", "Original", Purpose.IT);
        Assert.Throws<RuleViolation>(() => zone.Update("Changed", Purpose.Network, " ", new(18, 26, 35, 60), 1));
        Assert.That(zone.Name, Is.EqualTo("Original"));
        Assert.That(zone.Purpose, Is.EqualTo(Purpose.IT));
        Assert.That(zone.Version, Is.EqualTo(1));
    }

    [TestCase(0, 1)]
    [TestCase(1, 0)]
    [TestCase(-1, 4)]
    [TestCase(41, 3)]
    [TestCase(int.MaxValue, 2)]
    public void InvalidUIntervalsAreRejected(int start, int height) => Assert.Throws<RuleViolation>(() => new URange(start, height, 42));

    [Test]
    public void AdjacentPositionsDoNotOverlap() => Assert.That(new URange(1, 4, 42).Overlaps(new URange(5, 4, 42)), Is.False);

    [Test]
    public void PartialAndIdenticalOverlapAreDetected()
    {
        Assert.That(new URange(11, 4, 42).Overlaps(new URange(14, 4, 42)), Is.True);
        Assert.That(new URange(11, 4, 42).Overlaps(new URange(11, 4, 42)), Is.True);
    }

    [Test]
    public void TouchingTimeWindowsDoNotOverlap()
    {
        var at = DateTimeOffset.Parse("2026-10-13T10:00:00Z");
        Assert.That(new TimeWindow(at, at.AddHours(1)).Overlaps(new TimeWindow(at.AddHours(1), at.AddHours(2))), Is.False);
    }

    [Test]
    public void NonUtcAndReversedWindowsFail()
    {
        var at = DateTimeOffset.Parse("2026-10-13T10:00:00+02:00");
        Assert.Throws<RuleViolation>(() => new TimeWindow(at, at.AddHours(1)));
        Assert.Throws<RuleViolation>(() => new TimeWindow(at.ToUniversalTime(), at.ToUniversalTime()));
    }

    [TestCase(70, 60)]
    [TestCase(-1, 60)]
    [TestCase(0, 101)]
    public void InvalidHumidityIsRejected(decimal min, decimal max) => Assert.Throws<RuleViolation>(() => new EnvironmentLimits(18, 26, min, max));

    [Test]
    public void PartialLimitsAreRejected() => Assert.Throws<RuleViolation>(() => new EnvironmentLimits(18, null, null, null));

    [Test]
    public void CodesAreCanonical() => Assert.That(Text.Code(" ns-01 "), Is.EqualTo("NS-01"));

    [TestCase(0)]
    [TestCase(61)]
    public void RackHeightIsBounded(int height) => Assert.Throws<RuleViolation>(() => new Rack(Guid.NewGuid(), "R1", "Rack", height, null));

    [Test]
    public void ExactWeightLimitPassesButUnknownOrExcessFails()
    {
        RackRules.CheckWeight(800, [680m], 120m);
        Assert.Throws<RuleViolation>(() => RackRules.CheckWeight(800, [680m], 120.01m));
        Assert.Throws<RuleViolation>(() => RackRules.CheckWeight(800, [], null));
    }

    [Test]
    public void WeightSuggestionsPreferLowestCentreAndAreDeterministic()
    {
        var ranked = RackRules.RankPositions(42, 4, 120, [], []);
        Assert.That(ranked[0].StartU, Is.EqualTo(1));
        Assert.That(ranked.Select(x => x.StartU), Is.EqualTo(RackRules.RankPositions(42, 4, 120, [], []).Select(x => x.StartU)));
    }

    [Test]
    public void ReservationWindowsHaveStableMicrosecondPrecision()
    {
        var from = DateTimeOffset.Parse("2026-10-13T00:00:00.1234567Z");
        var window = new TimeWindow(from, from.AddHours(1));
        Assert.That(window.FromUtc, Is.EqualTo(DateTimeOffset.Parse("2026-10-13T00:00:00.123456Z")));
        Assert.That(window.UntilUtc, Is.EqualTo(DateTimeOffset.Parse("2026-10-13T01:00:00.123456Z")));
    }

    [Test]
    public void WindowsShorterThanPersistenceResolutionCannotCollapseToAnEmptyInterval()
    {
        var from = DateTimeOffset.Parse("2026-10-13T00:00:00.1234561Z");
        Assert.Throws<RuleViolation>(() => new TimeWindow(from, from.AddTicks(1)));
    }
}
