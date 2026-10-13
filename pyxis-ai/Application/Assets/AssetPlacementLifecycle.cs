using Pyxis.Domain;
using Pyxis.Domain.Assets;

namespace Pyxis.Application.Assets;

public sealed class AssetPlacementLifecycle(IAssetsRepository repo, AssetChanges changes) : IAssetPlacementLifecycle
{
    public async Task Installed(Guid assetId, Actor actor, Guid rackId, int startU, CancellationToken ct)
    {
        var asset = Flow.Found(await repo.Asset(assetId, ct), ErrorCodes.AssetNotFound);
        var before = asset.Status;
        asset.Install();
        changes.Record(asset, actor, AssetChangeActions.Installed, before, $"Rack {rackId}, {URange(asset, startU)}");
    }

    public async Task Moved(Guid assetId, Actor actor, Guid rackId, int startU, CancellationToken ct)
    {
        var asset = Flow.Found(await repo.Asset(assetId, ct), ErrorCodes.AssetNotFound);
        var before = asset.Status;
        asset.Moved();
        changes.Record(asset, actor, AssetChangeActions.Moved, before, $"Target rack {rackId}, {URange(asset, startU)}");
    }

    private static string URange(Asset asset, int startU) => $"U{startU}–U{startU + asset.HeightU - 1}";
}
