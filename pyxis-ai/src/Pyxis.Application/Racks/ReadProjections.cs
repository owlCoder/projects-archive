using Pyxis.Contracts;
using Pyxis.Domain.Racks;
using Pyxis.Application.Sites;
using Pyxis.Application.Spaces;
namespace Pyxis.Application.Racks;

public static class RackProjection
{
    public static async Task<RackLayoutDto> Layout(Rack rack, IRacksRepository repo, DateTimeOffset atUtc, CancellationToken ct, bool parentOperational = true, IAssetCatalogPort? assets = null)
    {
        var placements = await repo.Placements(rack.Id, ct);
        var reservations = await repo.CurrentReservations(rack.Id, atUtc, ct);
        var names = new Dictionary<Guid, string>();
        if (assets is not null)
        {
            foreach (var placement in placements)
            {
                try
                {
                    var asset = await assets.Find(placement.AssetId, ct);
                    if (asset is not null)
                        names[placement.AssetId] = asset.Name;
                }
                catch (AppFault error) when (error.Error.Kind == ErrorKind.Unavailable) { names[placement.AssetId] = "Name unavailable · " + placement.AssetId.ToString()[..8]; }
            }
        }
        var current = reservations.Where(x => x.Status == ReservationStatus.Confirmed && new TimeWindow(x.FromUtc, x.UntilUtc).Contains(atUtc)).ToArray();
        var occupied = placements.Sum(x => x.HeightU);
        var reserved = current.Sum(x => x.HeightU);
        var operational = rack.IsActive && parentOperational;
        var free = rack.HeightU - occupied - reserved;
        var rows = Enumerable.Range(1, rack.HeightU).Reverse().Select(u =>
        {
            var p = placements.FirstOrDefault(x => u >= x.StartU && u < x.StartU + x.HeightU);
            if (p is not null)
                return new URowDto(u, "Occupied", p.Id, $"{names.GetValueOrDefault(p.AssetId, "Asset " + p.AssetId.ToString()[..8])} · U{p.StartU}–U{p.StartU + p.HeightU - 1}");
            var r = current.FirstOrDefault(x => u >= x.StartU && u < x.StartU + x.HeightU);
            return r is null ? new URowDto(u, operational ? "Free" : "Blocked", null, operational ? "Available" : "Infrastructure is inactive") : new URowDto(u, "Reserved", r.Id, $"Reserved · U{r.StartU}–U{r.StartU + r.HeightU - 1}");
        }).ToArray();
        return new(rack.Dto(), new(rack.HeightU, occupied, reserved, operational ? free : 0, 1, atUtc, "Complete", operational ? 0 : free), rows, placements.Select(x => x.Dto()).ToArray(), reservations.Select(x => x.Dto()).ToArray());
    }
}
public sealed class SiteCapacityReader(IRacksRepository repo, IZonePlacementPolicy zones) : ISiteCapacityReader
{
    public async Task<CapacityDto> Read(Guid siteId, DateTimeOffset atUtc, CancellationToken ct)
    {
        var racks = await repo.RacksForZones(await zones.ZoneIdsForSite(siteId, ct), ct);
        var total = 0;
        var occupied = 0;
        var reserved = 0;
        var available = 0;
        var blocked = 0;
        foreach (var rack in racks)
        {
            var parent = await zones.Read(rack.ZoneId, ct);
            var layout = await RackProjection.Layout(rack, repo, atUtc, ct, parent.IsPlacementAllowed);
            total += rack.HeightU;
            occupied += layout.Capacity.OccupiedU!.Value;
            reserved += layout.Capacity.ReservedU!.Value;
            available += layout.Capacity.AvailableU!.Value;
            blocked += layout.Capacity.BlockedU!.Value;
        }
        return new(total, occupied, reserved, available, racks.Count, atUtc, "Complete", blocked);
    }
}
public sealed class UnavailableSiteCapacityReader : ISiteCapacityReader
{
    public Task<CapacityDto> Read(Guid siteId, DateTimeOffset atUtc, CancellationToken ct) => Task.FromResult(new CapacityDto(null, null, null, null, null, atUtc, "NotAvailable"));
}
public sealed class ZoneInventoryReader(IRacksRepository repo, IAssetCatalogPort assets) : IZoneInventoryReader
{
    public async Task<ZoneInventoryDto> Read(Guid zoneId, int page, int size, CancellationToken ct)
    {
        Mapping.Page(Array.Empty<int>(), page, size);
        var selection = await repo.RackPage(zoneId, page, size, ct);
        var racks = selection.Items;
        var placements = new List<PlacementDto>();
        var known = new List<AssetPlacementContract>();
        foreach (var rack in racks)
            placements.AddRange((await repo.Placements(rack.Id, ct)).Select(x => x.Dto()));
        foreach (var p in placements)
        {
            try
            {
                var asset = await assets.Find(p.AssetId, ct);
                if (asset is null)
                    return new(racks.Select(x => x.Dto()).ToArray(), placements, known, "Partial", page, size, selection.Total);
                known.Add(asset);
            }
            catch (AppFault error) when (error.Error.Kind == ErrorKind.Unavailable) { return new(racks.Select(x => x.Dto()).ToArray(), placements, known, "Partial", page, size, selection.Total); }
        }
        return new(racks.Select(x => x.Dto()).ToArray(), placements, known, "Complete", page, size, selection.Total);
    }
}
public sealed class UnavailableZoneInventoryReader : IZoneInventoryReader
{
    public Task<ZoneInventoryDto> Read(Guid zoneId, int page, int size, CancellationToken ct) => Task.FromResult(new ZoneInventoryDto([], [], [], "NotAvailable", page, size));
}
