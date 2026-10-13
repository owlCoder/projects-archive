using Pyxis.Application.Assets;
using Pyxis.Application.Spaces;
using Pyxis.Contracts;
namespace Pyxis.Application.Racks;

public sealed class PhysicalAssetLocations(IRacksRepository repo, IZonePlacementPolicy zones) : IPhysicalAssetLocations
{
    public async Task<PhysicalAssetLocation?> Read(Guid assetId, Actor actor, CancellationToken ct)
    {
        var placement = await repo.PlacementByAsset(assetId, ct);
        if (placement is null)
            return null;
        actor.Require("infrastructure:read");
        var rack = Flow.Found(await repo.Rack(placement.RackId, ct), "RACK_NOT_FOUND");
        var zone = await zones.Read(rack.ZoneId, ct);
        actor.ZoneAccess(zone.AccessClass, zone.RequiredPermission, zone.AllowedRoles);
        return new(placement.Id, rack.Id, rack.ZoneId, placement.StartU, placement.HeightU, rack.IsActive && zone.IsPlacementAllowed, zone.Purpose, $"{zone.SiteCode} / {zone.ZoneCode} / {rack.Code}");
    }
    public async Task Release(Guid assetId, Actor actor, CancellationToken ct)
    {
        if (await Read(assetId, actor, ct) is null)
            return;
        actor.Require("infrastructure:manage");
        var placement = Flow.Found(await repo.PlacementByAsset(assetId, ct));
        repo.Remove(placement);
    }
}
