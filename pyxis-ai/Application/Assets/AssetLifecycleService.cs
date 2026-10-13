using Pyxis.Application.Racks;
using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Assets;
using Pyxis.Domain.Security;

namespace Pyxis.Application.Assets;

// Lifecycle transitions of one asset, including the asset-centred entry points into rack placement.
public sealed class AssetLifecycleService(
    IAssetsRepository repo, AssetAccess access, AssetChanges changes, IPhysicalAssetLocations locations,
    PlacementsService placements, IActorContext actors, UseCases useCases)
{
    public Task<Result<AssetDto>> ChangeStatus(Guid id, AssetStatusInput input, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.StatusChanged, async (actor, token) =>
        {
            var (asset, location) = await access.Visible(id, actor, token);
            await RequireNoOpenRma(id, "Complete the open RMA before changing operational status.", token);
            var next = Text.EnumValue<LifecycleStatus>(input.Status, ErrorCodes.AssetStatusInvalid);
            Flow.Require(location is not null, ErrorCodes.AssetLocationRequired, "A physical placement is required.");
            if (next == LifecycleStatus.Operational)
                Flow.Require(location!.IsOperational, ErrorCodes.AssetLocationInactive, "Commissioning requires operational parent infrastructure.");
            var before = asset.Status;
            asset.ChangeOperationalStatus(next, hasLocation: true, input.Version);
            changes.Record(asset, actor, AssetChangeActions.StatusChanged, before, $"Operational status: {asset.Status}");
            return asset.Dto();
        }, ct);

    // Retiring frees the rack position in the same transaction, so the U range is never left held by retired equipment.
    public Task<Result<AssetDto>> Retire(Guid id, AssetReasonInput input, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.Retired, async (actor, token) =>
        {
            var (asset, _) = await access.Visible(id, actor, token);
            var reason = Text.Required(input.Reason, Text.NoteMaxLength);
            await RequireNoOpenRma(id, "Complete the open RMA before withdrawal.", token);
            var before = asset.Status;
            asset.Retire(input.Version);
            await locations.Release(id, actor, token);
            changes.Record(asset, actor, AssetChangeActions.Retired, before, reason);
            return asset.Dto();
        }, ct);

    public Task<Result<AssetDto>> Decommission(Guid id, AssetReasonInput input, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.Decommissioned, async (actor, token) =>
        {
            var (asset, _) = await access.Visible(id, actor, token);
            var reason = Text.Required(input.Reason, Text.NoteMaxLength);
            var before = asset.Status;
            asset.Decommission(input.Version);
            changes.Record(asset, actor, AssetChangeActions.Decommissioned, before, reason);
            return asset.Dto();
        }, ct);

    // Placement stays a racks use case with its own authorization; this only adds the asset permission in front of it.
    public Task<Result<PlacementDto>> Install(Guid id, AssetInstallInput input, CancellationToken ct) =>
        Flow.Run(async () =>
        {
            actors.Current.Require(Permissions.AssetsManage);
            var request = new PlacementInput(id, input.StartU, input.ReservationId);
            return (await placements.Install(input.RackId, request, ct)).ValueOrThrow();
        });

    public Task<Result<PlacementDto>> Move(Guid id, MoveInput input, CancellationToken ct) =>
        Flow.Run(async () =>
        {
            var actor = actors.Current;
            actor.Require(Permissions.AssetsManage);
            var location = Flow.Found(await locations.Read(id, actor, ct), ErrorCodes.AssetLocationRequired);
            return (await placements.Move(location.PlacementId, input, ct)).ValueOrThrow();
        });

    private async Task RequireNoOpenRma(Guid assetId, string message, CancellationToken ct) =>
        Flow.Require(!await repo.HasActiveRma(assetId, ct), ErrorCodes.AssetRmaOpen, message);
}
