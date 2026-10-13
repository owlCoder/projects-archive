using Pyxis.Application.Assets;
using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Racks;
using Pyxis.Domain.Security;

namespace Pyxis.Application.Racks;

public sealed class PhysicalAssetLocations(IRacksRepository repo, RackAccess access) : IPhysicalAssetLocations
{
    public async Task<PhysicalAssetLocation?> Read(Guid assetId, Actor actor, CancellationToken ct) =>
        (await Locate(assetId, actor, ct))?.Location;

    public async Task Release(Guid assetId, Actor actor, CancellationToken ct)
    {
        var located = await Locate(assetId, actor, ct);
        if (located is null)
            return;
        actor.Require(Permissions.InfrastructureManage);
        repo.Remove(located.Placement);
    }

    // An uninstalled asset has no location to protect; an installed one is visible only with infrastructure and zone access.
    private async Task<Located?> Locate(Guid assetId, Actor actor, CancellationToken ct)
    {
        var placement = await repo.PlacementByAsset(assetId, ct);
        if (placement is null)
            return null;
        actor.Require(Permissions.InfrastructureRead);
        var (rack, zone) = await access.VisibleRack(placement.RackId, actor, ct, ErrorCodes.RackNotFound);
        var isOperational = rack.IsActive && zone.IsPlacementAllowed;
        var location = new PhysicalAssetLocation(
            placement.Id, rack.Id, rack.ZoneId, placement.StartU, placement.HeightU, isOperational, zone.Purpose, rack.Label(zone));
        return new(placement, location);
    }

    private sealed record Located(RackPlacement Placement, PhysicalAssetLocation Location);
}
