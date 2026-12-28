using Pyxis.Application.Spaces;
using Pyxis.Contracts;

namespace Pyxis.Application.Racks;

public sealed class ZoneInventoryReader(IRacksRepository repo, IAssetCatalogPort assets) : IZoneInventoryReader
{
    public async Task<ZoneInventoryDto> Read(Guid zoneId, int page, int size, CancellationToken ct)
    {
        Paging.Validate(page, size);
        var racks = await repo.RackPage(zoneId, page, size, ct);
        var placements = new List<PlacementDto>();
        foreach (var rack in racks.Items)
            placements.AddRange((await repo.Placements(rack.Id, ct)).Select(x => x.Dto()));
        // The first asset the catalog cannot describe marks the page partial; callers must not read it as complete.
        var known = new List<AssetPlacementContract>();
        var completeness = DataCompleteness.Complete;
        foreach (var placement in placements)
        {
            var asset = await FindOrNull(placement.AssetId, ct);
            if (asset is null)
            {
                completeness = DataCompleteness.Partial;
                break;
            }
            known.Add(asset);
        }
        return new(racks.Items.Select(x => x.Dto()).ToArray(), placements, known, completeness, page, size, racks.Total);
    }

    private async Task<AssetPlacementContract?> FindOrNull(Guid assetId, CancellationToken ct)
    {
        try
        {
            return await assets.Find(assetId, ct);
        }
        catch (AppFault fault) when (fault.Error.Kind == ErrorKind.Unavailable)
        {
            return null;
        }
    }
}
