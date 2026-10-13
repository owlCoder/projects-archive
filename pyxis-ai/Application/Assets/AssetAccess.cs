using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Assets;

namespace Pyxis.Application.Assets;

// Loads an asset and proves the caller may see where it is installed before any of its state is used.
public sealed class AssetAccess(IAssetsRepository repo, IPhysicalAssetLocations locations)
{
    public async Task<(Asset Asset, PhysicalAssetLocation? Location)> Visible(Guid assetId, Actor actor, CancellationToken ct)
    {
        var asset = Flow.Found(await repo.Asset(assetId, ct), ErrorCodes.AssetNotFound);
        return (asset, await locations.Read(assetId, actor, ct));
    }
}
