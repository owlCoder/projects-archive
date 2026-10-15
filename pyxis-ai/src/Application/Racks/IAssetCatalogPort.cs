using Pyxis.Contracts;

namespace Pyxis.Application.Racks;

// The asset facts placement needs (height, mass, owner, status); racks never read asset tables directly.
public interface IAssetCatalogPort
{
    Task<AssetPlacementContract?> Find(Guid id, CancellationToken cancellationToken);
}
