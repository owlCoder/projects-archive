using Pyxis.Contracts;
using Pyxis.Infrastructure.Auth;

namespace Pyxis.Infrastructure.ExternalAssets;

// Development fixture data and a controlled catalog-failure switch for tests; never the live catalog.
public sealed class DemoAssetCatalog
{
    public bool IsAvailable { get; set; } = true;

    public static readonly IReadOnlyList<AssetPlacementContract> Catalog =
    [
        new(Guid.Parse("a0000000-0000-0000-0000-000000000001"), "Asset-S1", 4, 120, ["IT", "Mixed"], AssetPlacementStatus.Installable, DemoIds.TenantA),
        new(Guid.Parse("a0000000-0000-0000-0000-000000000002"), "Network switch", 1, 20, ["IT", "Network", "Mixed"], AssetPlacementStatus.Installable, null),
        new(Guid.Parse("a0000000-0000-0000-0000-000000000003"), "Tenant-B server", 2, 60, ["IT", "Mixed"], AssetPlacementStatus.Installable, DemoIds.TenantB),
        new(Guid.Parse("a0000000-0000-0000-0000-000000000004"), "Decommissioned server", 4, 120, ["IT"], "Decommissioned", null),
        new(Guid.Parse("a0000000-0000-0000-0000-000000000005"), "Unknown mass", 2, null, ["IT"], AssetPlacementStatus.Installable, null),
        new(Guid.Parse("a0000000-0000-0000-0000-000000000006"), "Heavy platform server", 4, 800, ["IT", "Mixed"], AssetPlacementStatus.Installable, null)
    ];
}
