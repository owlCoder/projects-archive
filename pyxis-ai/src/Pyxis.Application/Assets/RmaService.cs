using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Assets;
namespace Pyxis.Application.Assets;

public sealed class RmaService(IAssetsRepository repo, IActorContext actors, IUnitOfWork work,
    IPhysicalAssetLocations locations, AssetChanges changes, TimeProvider clock)
{
    public Task<Result<Page<RmaDto>>> List(Guid assetId, int page, int size, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = actors.Current;
        actor.Require("assets:read");
        Mapping.Page(Array.Empty<int>(), page, size);
        return await work.Read(async token =>
        {
            Flow.Found(await repo.Asset(assetId, token), "ASSET_NOT_FOUND");
            await locations.Read(assetId, actor, token);
            var result = await repo.Rmas(assetId, page, size, token);
            return new Page<RmaDto>(result.Items.Select(x => x.Dto()).ToArray(), page, size, result.Total);
        }, ct);
    });
    public Task<Result<RmaDto>> Open(Guid assetId, RmaInput input, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = actors.Current;
        actor.Require("assets:manage");
        return await work.Write(actor, "assets.rma.open", async token =>
        {
            var asset = Flow.Found(await repo.Asset(assetId, token), "ASSET_NOT_FOUND");
            await locations.Read(assetId, actor, token);
            Flow.Require(!await repo.HasActiveRma(assetId, token), "RMA_ALREADY_OPEN", "An RMA is already active.");
            var rma = new RmaCase(assetId, input.Reference, input.Reason, clock.GetUtcNow());
            var before = asset.Status;
            asset.OpenRma(input.Version);
            repo.Add(rma);
            changes.Record(asset, actor, "RmaOpened", before, $"{rma.Reference}: {rma.Reason}");
            return rma.Dto();
        }, ct);
    });
    public Task<Result<RmaDto>> Ship(Guid id, long version, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = actors.Current;
        actor.Require("assets:manage");
        return await work.Write(actor, "assets.rma.ship", async token =>
        {
            var rma = Flow.Found(await repo.Rma(id, token), "RMA_NOT_FOUND");
            var asset = Flow.Found(await repo.Asset(rma.AssetId, token), "ASSET_NOT_FOUND");
            var before = asset.Status;
            rma.Ship(version);
            await locations.Release(asset.Id, actor, token);
            asset.ShipForRepair();
            changes.Record(asset, actor, "RmaShipped", before, rma.Reference);
            return rma.Dto();
        }, ct);
    });
    public Task<Result<RmaDto>> Resolve(Guid id, RmaResolutionInput input, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = actors.Current;
        actor.Require("assets:manage");
        return await work.Write(actor, "assets.rma.resolve", async token =>
        {
            var rma = Flow.Found(await repo.Rma(id, token), "RMA_NOT_FOUND");
            var asset = Flow.Found(await repo.Asset(rma.AssetId, token), "ASSET_NOT_FOUND");
            var before = asset.Status;
            rma.Resolve(input.Resolution, clock.GetUtcNow(), input.Version);
            asset.ReceiveRepair();
            changes.Record(asset, actor, "RmaResolved", before, $"{rma.Reference}: {rma.Resolution}");
            return rma.Dto();
        }, ct);
    });
}
