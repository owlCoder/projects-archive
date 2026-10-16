using Pyxis.Application.Sites;
using Pyxis.Contracts;
using Pyxis.Domain;

namespace Pyxis.Application.Spaces;

public sealed class ZonePlacementPolicy(ISpacesRepository repo, ISiteOperationalPolicy sites) : IZonePlacementPolicy
{
    public async Task<ZoneReadContract> Read(Guid zoneId, CancellationToken ct)
    {
        var zone = Flow.Found(await repo.Zone(zoneId, ct), ErrorCodes.ZoneNotFound);
        var room = Flow.Found(await repo.Room(zone.RoomId, ct));
        var site = await sites.ByBuilding(room.BuildingId, ct);
        // The first inactive ancestor, outermost first, explains why placement is blocked.
        var blockedBy = !site.IsPlacementAllowed ? ErrorCodes.SiteClosed
            : !room.IsActive ? ErrorCodes.RoomInactive
            : !zone.IsActive ? ErrorCodes.ZoneInactive
            : "";
        return new(
            zone.Id, room.Id, site.SiteId, zone.Purpose.ToString(), blockedBy.Length == 0, blockedBy,
            zone.AccessClass.ToString(), zone.RequiredPermission, zone.AllowedRoles, site.SiteCode, zone.Code, zone.Name);
    }

    public async Task<IReadOnlyList<Guid>> ZoneIdsForSite(Guid siteId, CancellationToken ct) =>
        await repo.ZoneIdsForBuildings(await sites.BuildingIds(siteId, ct), ct);
}
