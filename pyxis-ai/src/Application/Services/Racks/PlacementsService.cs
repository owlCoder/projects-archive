using Pyxis.Application.Assets;
using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Racks;
using Pyxis.Domain.Security;

namespace Pyxis.Application.Racks;

public sealed class PlacementsService(
    IRacksRepository repo, RackAccess access, UseCases useCases, IAssetCatalogPort assets,
    IAssetPlacementLifecycle lifecycle, IReservationEntitlements entitlements, TimeProvider clock)
{
    public Task<Result<PlacementDto>> Install(Guid rackId, PlacementInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, RacksAudit.Installed, (actor, token) =>
            Install(rackId, input, actor, tenantId: null, token), ct);

    // A tenant installs only into its own reservation; rack and position come from that reservation, not the request.
    public Task<Result<PlacementDto>> FulfilOwn(Guid reservationId, FulfilInput input, CancellationToken ct) =>
        useCases.WriteOwn(RacksAudit.FulfilledOwn, async (actor, tenantId, token) =>
        {
            var reservation = Flow.Found(await repo.OwnReservation(reservationId, tenantId, token));
            await entitlements.Require(tenantId, reservation.RackId, token);
            var request = new PlacementInput(input.AssetId, reservation.StartU, reservation.Id);
            return await Install(reservation.RackId, request, actor, tenantId, token);
        }, ct);

    public Task<Result<PlacementDto>> Move(Guid placementId, MoveInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, RacksAudit.Moved, async (actor, token) =>
            await Move(Flow.Found(await repo.Placement(placementId, token)), input, actor, tenantId: null, token), ct);

    public Task<Result<PlacementDto>> MoveOwn(Guid placementId, MoveInput input, CancellationToken ct) =>
        useCases.WriteOwn(RacksAudit.MovedOwn, async (actor, tenantId, token) =>
            await Move(Flow.Found(await repo.OwnPlacement(placementId, tenantId, token)), input, actor, tenantId, token), ct);

    public Task<Result<IReadOnlyList<SuggestionDto>>> Suggestions(Guid rackId, Guid assetId, CancellationToken ct) =>
        useCases.Read<IReadOnlyList<SuggestionDto>>(Permissions.InfrastructureManage, async (actor, token) =>
        {
            var (rack, zone) = await access.OperationalRack(rackId, actor, token);
            var asset = await InstallableAsset(assetId, tenantId: null, token);
            Flow.Require(
                asset.WeightKg.HasValue,
                ErrorCodes.AssetWeightUnknown, "Weight is required for ranked placement suggestions.", ErrorKind.Validation);
            RequireCompatible(asset, zone);
            Flow.Require(await repo.PlacementByAsset(assetId, token) is null, ErrorCodes.AssetAlreadyInstalled, "Asset is already installed.");
            Flow.Require(asset.CanInstallNew, ErrorCodes.AssetNotInstallable, "Only received equipment can be suggested for installation.");
            var occupancy = await repo.Occupancy(rack, token);
            Flow.Require(
                !occupancy.HasUnknownWeight,
                ErrorCodes.PlacementWeightUnknown, "Existing placement mass is required for ranked suggestions.", ErrorKind.Unavailable);
            occupancy.RequireWeightCapacity(asset.WeightKg);
            return occupancy.RankPositions(asset.HeightU, asset.WeightKg!.Value, clock.GetUtcNow()).Select(x => x.Dto()).ToArray();
        }, ct);

    private async Task<PlacementDto> Install(Guid rackId, PlacementInput input, Actor actor, Guid? tenantId, CancellationToken ct)
    {
        var (rack, zone) = await access.OperationalRack(rackId, actor, ct);
        var asset = await InstallableAsset(input.AssetId, tenantId, ct);
        RequireCompatible(asset, zone);
        var range = new URange(input.StartU, asset.HeightU, rack.HeightU);
        var existing = await repo.PlacementByAsset(asset.AssetId, ct);
        if (existing is not null)
        {
            // Retrying the same install is a no-op; anything else would give one asset two locations.
            var isRetry = existing.IsAt(rackId, range.StartU) && (!tenantId.HasValue || existing.TenantId == tenantId);
            return isRetry
                ? existing.Dto()
                : throw new AppFault(ErrorCodes.AssetAlreadyInstalled, "Asset already has a physical location.", ErrorKind.Conflict);
        }
        Flow.Require(asset.CanInstallNew, ErrorCodes.AssetNotInstallable, "Only received equipment can create a new placement.");
        var now = clock.GetUtcNow();
        var reservation = input.ReservationId is { } reservationId
            ? await FulfilReservation(reservationId, rackId, range, asset, tenantId, now, ct)
            : null;
        var occupancy = await repo.Occupancy(rack, ct);
        occupancy.RequireFreeForPlacement(range, now, fulfilledReservationId: reservation?.Id);
        occupancy.RequireWeightCapacity(asset.WeightKg);
        var placement = new RackPlacement(rack.Id, asset.AssetId, range, asset.WeightKg, asset.OwnerTenantId, now);
        repo.Add(placement);
        await lifecycle.Installed(asset.AssetId, actor, rack.Id, range.StartU, ct);
        return placement.Dto();
    }

    private async Task<RackReservation> FulfilReservation(
        Guid reservationId, Guid rackId, URange range, AssetPlacementContract asset, Guid? tenantId, DateTimeOffset now, CancellationToken ct)
    {
        var reservation = Flow.Found(tenantId is { } tenant
            ? await repo.OwnReservation(reservationId, tenant, ct)
            : await repo.Reservation(reservationId, ct));
        Flow.Require(
            reservation.RackId == rackId && reservation.StartU == range.StartU && reservation.HeightU == range.HeightU,
            ErrorCodes.ReservationRangeMismatch, "Reservation must match rack and asset height.");
        Flow.Require(
            reservation.TenantId == asset.OwnerTenantId || reservation.OwnerScope == OwnerScope.Platform,
            ErrorCodes.AssetScopeDenied, "Asset owner does not match the reservation.", ErrorKind.NotFound);
        reservation.Fulfil(now);
        return reservation;
    }

    // The placement row is updated in place, so the asset never exists in two positions, not even transiently.
    private async Task<PlacementDto> Move(RackPlacement placement, MoveInput input, Actor actor, Guid? tenantId, CancellationToken ct)
    {
        await access.VisibleRack(placement.RackId, actor, ct);
        if (tenantId is { } tenant)
            await entitlements.Require(tenant, input.TargetRackId, ct);
        var (target, zone) = await access.OperationalRack(input.TargetRackId, actor, ct);
        var asset = await InstallableAsset(placement.AssetId, tenantId, ct);
        Flow.Require(
            asset.HeightU == placement.HeightU && asset.WeightKg == placement.WeightKg && asset.OwnerTenantId == placement.TenantId,
            ErrorCodes.AssetSnapshotChanged, "Asset dimensions or ownership changed; reconcile the placement before moving.");
        RequireCompatible(asset, zone);
        if (placement.IsAt(target.Id, input.TargetStartU))
            return placement.Dto();
        var range = new URange(input.TargetStartU, placement.HeightU, target.HeightU);
        var occupancy = await repo.Occupancy(target, ct);
        occupancy.RequireFreeForPlacement(range, clock.GetUtcNow(), movingPlacementId: placement.Id);
        occupancy.RequireWeightCapacity(asset.WeightKg, movingPlacementId: placement.Id);
        placement.Move(target.Id, range.StartU, target.HeightU);
        await lifecycle.Moved(asset.AssetId, actor, target.Id, range.StartU, ct);
        return placement.Dto();
    }

    // For a tenant, someone else's asset is reported as not found so its existence is not disclosed.
    private async Task<AssetPlacementContract> InstallableAsset(Guid assetId, Guid? tenantId, CancellationToken ct)
    {
        var asset = Flow.Found(await assets.Find(assetId, ct), ErrorCodes.AssetNotFound);
        Flow.Require(asset.LifecycleStatus == AssetPlacementStatus.Installable, ErrorCodes.AssetNotInstallable, "Asset is not installable.");
        if (tenantId.HasValue)
            Flow.Require(asset.OwnerTenantId == tenantId, ErrorCodes.AssetScopeDenied, "Asset does not belong to this tenant.", ErrorKind.NotFound);
        return asset;
    }

    private static void RequireCompatible(AssetPlacementContract asset, ZoneReadContract zone) =>
        Flow.Require(
            asset.AllowedZonePurposes.Contains(zone.Purpose),
            ErrorCodes.ZonePurposeIncompatible, "Asset is incompatible with the zone purpose.");
}
