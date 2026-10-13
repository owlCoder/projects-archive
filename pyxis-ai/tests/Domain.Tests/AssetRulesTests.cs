using NUnit.Framework;
using Pyxis.Domain;
using Pyxis.Domain.Assets;

namespace Pyxis.Domain.Tests;

public class AssetRulesTests
{
    [TestCase(0.004)]
    [TestCase(800.001)]
    public void RackMassLimitCannotBeSilentlyRounded(decimal limit) => Assert.Throws<RuleViolation>(() => new Pyxis.Domain.Racks.Rack(Guid.NewGuid(), "R", "Rack", 42, limit));

    private static Asset New() => new("S1", "Server", AssetType.Server, " s/n-1 ", 4, 120, "IT", DateTimeOffset.UtcNow);

    [Test]
    public void SerialIsCanonicalAndOptional()
    {
        Assert.That(New().SerialNumber, Is.EqualTo("S/N-1"));
        Assert.That(Asset.NormalizeSerial(" "), Is.Null);
    }

    [Test]
    public void CommissionRequiresPhysicalInstallation() => Assert.Throws<RuleViolation>(() => New().ChangeOperationalStatus(LifecycleStatus.Operational, false, 1));

    [Test]
    public void DecommissionIsTerminalAndRequiresRetirement()
    {
        var asset = New();
        Assert.Throws<RuleViolation>(() => asset.Decommission(1));
        asset.Retire(1);
        asset.Decommission(2);
        Assert.That(asset.CanUsePlacement, Is.False);
        Assert.Throws<RuleViolation>(asset.Install);
        Assert.Throws<RuleViolation>(asset.Moved);
    }

    [Test]
    public void ValidLifecyclePreservesExplicitStates()
    {
        var a = New();
        a.Install();
        a.ChangeOperationalStatus(LifecycleStatus.Operational, true, 2);
        a.ChangeOperationalStatus(LifecycleStatus.Maintenance, true, 3);
        a.ChangeOperationalStatus(LifecycleStatus.Operational, true, 4);
        Assert.That(a.Status, Is.EqualTo(LifecycleStatus.Operational));
        Assert.That(a.Version, Is.EqualTo(5));
    }

    [TestCase(-1)]
    [TestCase(120.001)]
    public void InvalidMassCannotEnterSnapshot(decimal kg) => Assert.Throws<RuleViolation>(() => new Asset("S", "Server", AssetType.Server, null, 4, kg, "IT", DateTimeOffset.UtcNow));

    [Test]
    public void ComponentChangeRequiresReceivedOrMaintenance()
    {
        var a = New();
        a.Install();
        Assert.Throws<RuleViolation>(a.CheckComponentChange);
        a.ChangeOperationalStatus(LifecycleStatus.Maintenance, true, 2);
        Assert.DoesNotThrow(a.CheckComponentChange);
    }

    [Test]
    public void RepairMustBeShippedBeforeResolution()
    {
        var rma = new RmaCase(Guid.NewGuid(), "RMA-1", "Fault", DateTimeOffset.UtcNow);
        Assert.Throws<RuleViolation>(() => rma.Resolve("Fixed", DateTimeOffset.UtcNow, 1));
        rma.Ship(1);
        rma.Resolve("Fixed", DateTimeOffset.UtcNow, 2);
        Assert.That(rma.Status, Is.EqualTo(RmaStatus.Resolved));
    }

    [Test]
    public void ShippedAssetCannotBeInstalled()
    {
        var a = New();
        a.OpenRma(1);
        a.ShipForRepair();
        Assert.That(a.CanUsePlacement, Is.False);
        Assert.Throws<RuleViolation>(a.Install);
        a.ReceiveRepair();
        Assert.That(a.Status, Is.EqualTo(LifecycleStatus.Received));
    }
}
