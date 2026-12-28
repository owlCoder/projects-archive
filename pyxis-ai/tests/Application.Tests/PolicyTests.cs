using NUnit.Framework;
using Pyxis.Application;
using Pyxis.Application.Racks;
using Pyxis.Application.Spaces;
using Pyxis.Contracts;

namespace Pyxis.Application.Tests;

public class PolicyTests
{
    [Test]
    public void FailureRequiresAnActualError() => Assert.Throws<ArgumentNullException>(() => Result<int>.Failure(null!));

    private static Actor Actor(Guid? tenant = null, params string[] permissions) => new(Guid.NewGuid(), tenant, permissions.ToHashSet(), new HashSet<string>(["TenantUser"]), "test");

    [Test]
    public void FailureDoesNotExposeFallbackSuccess() => Assert.Throws<InvalidOperationException>(() => _ = Result<SiteDto>.Failure(new("FORBIDDEN", "Denied", ErrorKind.Forbidden)).Value);

    [Test]
    public void SuccessCannotContainNull() => Assert.Throws<ArgumentNullException>(() => Result<SiteDto>.Success(null!));

    [Test]
    public void ADisplayRoleDoesNotGrantInfrastructureAccess() => Assert.Throws<AppFault>(() => Actor().Require("infrastructure:manage"));

    [Test]
    public void AVerifiedTenantStillNeedsOwnReservationPermission() => Assert.Throws<AppFault>(() => Actor(Guid.NewGuid()).RequireTenant());

    [Test]
    public void PermissionWithoutTenantCannotSelectATenant() => Assert.Throws<AppFault>(() => Actor(null, "reservations:own").RequireTenant());

    [Test]
    public void RestrictedZoneChecksPermissionAndRole()
    {
        var actor = new Actor(Guid.NewGuid(), null, new HashSet<string>(["zone:restricted:manage"]), new HashSet<string>(["Operator"]), "test");
        Assert.Throws<AppFault>(() => ZoneAccess.Require(actor, "Controlled", "zone:restricted:manage", "InfrastructureAdmin"));
        Assert.DoesNotThrow(() => ZoneAccess.Require(actor, "Controlled", "zone:restricted:manage", "Operator"));
    }

    [Test]
    public async Task UnavailableCapacityKeepsUnknownValuesNull()
    {
        var result = await new UnavailableSiteCapacityReader().Read(Guid.NewGuid(), DateTimeOffset.UtcNow, default);
        Assert.That(result.DataCompleteness, Is.EqualTo("NotAvailable"));
        Assert.That(result.TotalRackU, Is.Null);
        Assert.That(result.AvailableU, Is.Null);
    }

    [Test]
    public async Task UnavailableInventoryIsNotAClaimOfAnEmptyInventory()
    {
        var result = await new UnavailableZoneInventoryReader().Read(Guid.NewGuid(), 1, 50, default);
        Assert.That(result.DataCompleteness, Is.EqualTo("NotAvailable"));
    }

    [TestCase(0, 50)]
    [TestCase(1, 101)]
    [TestCase(1, 0)]
    [TestCase(int.MaxValue, 100)]
    public void PagingRejectsUnboundedOrOverflowingRequests(int page, int size) => Assert.Throws<AppFault>(() => Paging.Slice([1, 2], page, size));
}
