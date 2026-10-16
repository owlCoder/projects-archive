using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Assets;
using Pyxis.Domain.Security;

namespace Pyxis.Application.Assets;

public sealed class RmaService(
    IAssetsRepository repo, AssetAccess access, AssetChanges changes, IPhysicalAssetLocations locations, UseCases useCases, TimeProvider clock)
{
    public Task<Result<Page<RmaDto>>> List(Guid assetId, int page, int size, CancellationToken ct) =>
        useCases.Read(Permissions.AssetsRead, async (actor, token) =>
        {
            Paging.Validate(page, size);
            await access.Visible(assetId, actor, token);
            return (await repo.Rmas(assetId, page, size, token)).Map(x => x.Dto());
        }, ct);

    public Task<Result<RmaDto>> Open(Guid assetId, RmaInput input, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.RmaOpened, async (actor, token) =>
        {
            var (asset, _) = await access.Visible(assetId, actor, token);
            Flow.Require(!await repo.HasActiveRma(assetId, token), ErrorCodes.RmaAlreadyOpen, "An RMA is already active.");
            var rma = new RmaCase(assetId, input.Reference, input.Reason, clock.GetUtcNow());
            var before = asset.Status;
            asset.OpenRma(input.Version);
            repo.Add(rma);
            changes.Record(asset, actor, AssetChangeActions.RmaOpened, before, $"{rma.Reference}: {rma.Reason}");
            return rma.Dto();
        }, ct);

    // Shipping takes the device out of its rack, so the position is released in the same transaction.
    public Task<Result<RmaDto>> Ship(Guid id, long version, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.RmaShipped, async (actor, token) =>
        {
            var (rma, asset) = await RmaWithAsset(id, token);
            var before = asset.Status;
            rma.Ship(version);
            await locations.Release(asset.Id, actor, token);
            asset.ShipForRepair();
            changes.Record(asset, actor, AssetChangeActions.RmaShipped, before, rma.Reference);
            return rma.Dto();
        }, ct);

    // The repaired device returns as received stock; putting it back into a rack is a new, explicit install.
    public Task<Result<RmaDto>> Resolve(Guid id, RmaResolutionInput input, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.RmaResolved, async (actor, token) =>
        {
            var (rma, asset) = await RmaWithAsset(id, token);
            var before = asset.Status;
            rma.Resolve(input.Resolution, clock.GetUtcNow(), input.Version);
            asset.ReceiveRepair();
            changes.Record(asset, actor, AssetChangeActions.RmaResolved, before, $"{rma.Reference}: {rma.Resolution}");
            return rma.Dto();
        }, ct);

    private async Task<(RmaCase Rma, Asset Asset)> RmaWithAsset(Guid rmaId, CancellationToken ct)
    {
        var rma = Flow.Found(await repo.Rma(rmaId, ct), ErrorCodes.RmaNotFound);
        return (rma, Flow.Found(await repo.Asset(rma.AssetId, ct), ErrorCodes.AssetNotFound));
    }
}
