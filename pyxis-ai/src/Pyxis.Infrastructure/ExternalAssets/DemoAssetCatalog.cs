using Pyxis.Application;
using Pyxis.Contracts;
using Pyxis.Infrastructure.Auth;
namespace Pyxis.Infrastructure.ExternalAssets;

public sealed class DemoAssetCatalog : IAssetCatalogPort
{
    public bool IsAvailable { get; set; } = true;
    public static readonly IReadOnlyList<AssetPlacementContract> Catalog =
    [
        new(Guid.Parse("a0000000-0000-0000-0000-000000000001"), "Asset-S1", 4, 120, ["IT", "Mixed"], "Installable", DemoIds.TenantA),
        new(Guid.Parse("a0000000-0000-0000-0000-000000000002"), "Network switch", 1, 20, ["IT", "Network", "Mixed"], "Installable", null),
        new(Guid.Parse("a0000000-0000-0000-0000-000000000003"), "Tenant-B server", 2, 60, ["IT", "Mixed"], "Installable", DemoIds.TenantB),
        new(Guid.Parse("a0000000-0000-0000-0000-000000000004"), "Decommissioned server", 4, 120, ["IT"], "Decommissioned", null),
        new(Guid.Parse("a0000000-0000-0000-0000-000000000005"), "Unknown mass", 2, null, ["IT"], "Installable", null),
        new(Guid.Parse("a0000000-0000-0000-0000-000000000006"), "Heavy platform server", 4, 800, ["IT", "Mixed"], "Installable", null)
    ];
    public Task<AssetPlacementContract?> Find(Guid id, CancellationToken ct)
    { if (!IsAvailable) throw new AppFault("ASSET_LOOKUP_UNAVAILABLE", "Demo asset catalog is unavailable.", ErrorKind.Unavailable); return Task.FromResult(Catalog.FirstOrDefault(x => x.AssetId == id)); }
}
public sealed class UnavailableAssetCatalog : IAssetCatalogPort
{
    public Task<AssetPlacementContract?> Find(Guid id, CancellationToken ct) => throw new AppFault("ASSET_LOOKUP_UNAVAILABLE", "R1-04 asset integration is not configured.", ErrorKind.Unavailable);
}
