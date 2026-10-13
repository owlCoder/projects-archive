using Pyxis.Application.Sites;
using Pyxis.Application.Spaces;
using Pyxis.Contracts;

namespace Pyxis.Application.Racks;

public sealed class SiteCapacityReader(IRacksRepository repo, IZonePlacementPolicy zones, RackLayoutReader layouts) : ISiteCapacityReader
{
    public async Task<CapacityDto> Read(Guid siteId, DateTimeOffset atUtc, CancellationToken ct)
    {
        var racks = await repo.RacksForZones(await zones.ZoneIdsForSite(siteId, ct), ct);
        var (total, occupied, reserved, available, blocked) = (0, 0, 0, 0, 0);
        foreach (var rack in racks)
        {
            var zone = await zones.Read(rack.ZoneId, ct);
            var capacity = await layouts.Capacity(rack, atUtc, zone.IsPlacementAllowed, ct);
            total += rack.HeightU;
            occupied += capacity.OccupiedU!.Value;
            reserved += capacity.ReservedU!.Value;
            available += capacity.AvailableU!.Value;
            blocked += capacity.BlockedU!.Value;
        }
        return new(total, occupied, reserved, available, racks.Count, atUtc, DataCompleteness.Complete, blocked);
    }
}
