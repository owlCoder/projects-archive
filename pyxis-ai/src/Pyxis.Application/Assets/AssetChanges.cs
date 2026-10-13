using Pyxis.Domain.Assets;
namespace Pyxis.Application.Assets;

public sealed class AssetChanges(IAssetsRepository repo, TimeProvider clock)
{
    public void Record(Asset asset, Actor actor, string action, LifecycleStatus before, string detail) =>
        repo.Add(new AssetChange(asset.Id, action, before, asset.Status, detail, actor.Id, clock.GetUtcNow(), actor.CorrelationId));
}
public sealed class AssetPlacementLifecycle(IAssetsRepository repo, AssetChanges changes) : IAssetPlacementLifecycle
{
    public async Task Installed(Guid id, Actor actor, Guid rackId, int startU, CancellationToken ct)
    {
        var asset = Flow.Found(await repo.Asset(id, ct), "ASSET_NOT_FOUND");
        var before = asset.Status;
        asset.Install();
        changes.Record(asset, actor, "Installed", before, $"Rack {rackId}, U{startU}–U{startU + asset.HeightU - 1}");
    }
    public async Task Moved(Guid id, Actor actor, Guid rackId, int startU, CancellationToken ct)
    {
        var asset = Flow.Found(await repo.Asset(id, ct), "ASSET_NOT_FOUND");
        var before = asset.Status;
        asset.Moved();
        changes.Record(asset, actor, "Moved", before, $"Target rack {rackId}, U{startU}–U{startU + asset.HeightU - 1}");
    }
}
public sealed class AssetPlacementCatalog(IAssetsRepository repo, Func<bool> available) : IAssetCatalogPort
{
    public async Task<Pyxis.Contracts.AssetPlacementContract?> Find(Guid id, CancellationToken ct)
    {
        if (!available())
            throw new AppFault("ASSET_LOOKUP_UNAVAILABLE", "Asset catalog is unavailable.", ErrorKind.Unavailable);
        var asset = await repo.Asset(id, ct);
        return asset is null ? null : new(asset.Id, asset.Name, asset.HeightU, asset.WeightKg,
            asset.AllowedPurposes.Split(','), asset.CanUsePlacement ? "Installable" : asset.Status.ToString(), asset.OwnerTenantId, asset.Status == LifecycleStatus.Received);
    }
}
