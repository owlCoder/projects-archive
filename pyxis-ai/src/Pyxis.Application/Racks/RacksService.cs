using Pyxis.Contracts;
using Pyxis.Application.Assets;
using Pyxis.Domain;
using Pyxis.Domain.Racks;
using Pyxis.Application.Spaces;
namespace Pyxis.Application.Racks;

public sealed class RacksService(IRacksRepository repo, IZonePlacementPolicy zones, IActorContext actors, IUnitOfWork work, IAssetCatalogPort assets, IAssetPlacementLifecycle lifecycle, IReservationEntitlements entitlements, TimeProvider clock)
{
    private Actor Require(string permission)
    {
        var actor = actors.Current;
        actor.Require(permission);
        return actor;
    }
    private async Task<ZoneReadContract> Zone(Guid zoneId, Actor actor, bool operational, CancellationToken ct)
    {
        var zone = await zones.Read(zoneId, ct);
        actor.ZoneAccess(zone.AccessClass, zone.RequiredPermission, zone.AllowedRoles);
        if (operational)
            Flow.Require(zone.IsPlacementAllowed, zone.ErrorCode, "Parent infrastructure is not operational.");
        return zone;
    }
    private async Task<Rack> OperationalRack(Guid id, Actor actor, CancellationToken ct)
    {
        var rack = Flow.Found(await repo.Rack(id, ct), "RACK_NOT_FOUND");
        await Zone(rack.ZoneId, actor, true, ct);
        Flow.Require(rack.IsActive, "RACK_INACTIVE", "Rack is inactive.");
        return rack;
    }
    private Task<Result<T>> AdminWrite<T>(string action, Func<Actor, CancellationToken, Task<T>> change, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("infrastructure:manage");
        return await work.Write(actor, action, token => change(actor, token), ct);
    });
    public Task<Result<IReadOnlyList<RackDto>>> List(Guid zoneId, CancellationToken ct) => Flow.Run<IReadOnlyList<RackDto>>(async () =>
    {
        var actor = Require("infrastructure:read");
        await Zone(zoneId, actor, false, ct);
        return (await repo.Racks(zoneId, ct)).Select(x => x.Dto()).ToArray();
    });
    public Task<Result<IReadOnlyList<PlacementTargetDto>>> Targets(CancellationToken ct) => Flow.Run<IReadOnlyList<PlacementTargetDto>>(async () =>
    {
        var actor = Require("infrastructure:read");
        return await work.Read(async token =>
        {
            var result = new List<PlacementTargetDto>();
            for (var page = 1; result.Count < 100; page++)
            {
                var batch = await repo.TargetRacks(page, 100, token);
                var cache = new Dictionary<Guid, ZoneReadContract>();
                foreach (var rack in batch)
                {
                    if (!cache.TryGetValue(rack.ZoneId, out var zone))
                        cache[rack.ZoneId] = zone = await zones.Read(rack.ZoneId, token);
                    if (!zone.IsPlacementAllowed)
                        continue;
                    try
                    {
                        actor.ZoneAccess(zone.AccessClass, zone.RequiredPermission, zone.AllowedRoles);
                    }
                    catch (AppFault error) when (error.Error.Kind == ErrorKind.Forbidden) { continue; }
                    result.Add(new(rack.Id, rack.Code, zone.SiteCode, zone.ZoneCode, $"{zone.SiteCode} / {zone.ZoneCode} / {rack.Code}"));
                    if (result.Count == 100)
                        break;
                }
                if (batch.Count < 100)
                    break;
            }
            return (IReadOnlyList<PlacementTargetDto>)result;
        }, ct);
    });

    public Task<Result<RackDto>> Get(Guid id, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("infrastructure:read");
        var rack = Flow.Found(await repo.Rack(id, ct));
        await Zone(rack.ZoneId, actor, false, ct);
        return rack.Dto();
    });
    public Task<Result<RackDto>> Create(Guid zoneId, RackInput input, CancellationToken ct) => AdminWrite("racks.create", async (actor, token) =>
    {
        await Zone(zoneId, actor, true, token);
        var rack = new Rack(zoneId, input.Code, input.Name, input.HeightU, input.WeightLimitKg);
        repo.Add(rack);
        return rack.Dto();
    }, ct);
    public Task<Result<RackDto>> Update(Guid id, RackInput input, CancellationToken ct) => AdminWrite("racks.update", async (actor, token) =>
    {
        var rack = Flow.Found(await repo.Rack(id, token));
        await Zone(rack.ZoneId, actor, false, token);
        var placements = await repo.Placements(id, token);
        var reservations = await repo.Reservations(id, token);
        foreach (var p in placements)
            _ = new URange(p.StartU, p.HeightU, input.HeightU);
        foreach (var p in reservations.Where(x => x.Status == ReservationStatus.Confirmed && x.UntilUtc > clock.GetUtcNow()))
            _ = new URange(p.StartU, p.HeightU, input.HeightU);
        RackRules.CheckWeight(input.WeightLimitKg, placements.Select(x => x.WeightKg), 0);
        rack.Update(input.Name, input.HeightU, input.WeightLimitKg, input.Version);
        return rack.Dto();
    }, ct);
    public Task<Result<RackDto>> Status(Guid id, bool active, long version, CancellationToken ct) => AdminWrite("racks.status", async (actor, token) =>
    {
        var rack = Flow.Found(await repo.Rack(id, token));
        await Zone(rack.ZoneId, actor, active, token);
        rack.SetActive(active, version);
        return rack.Dto();
    }, ct);
    public Task<Result<RackLayoutDto>> Layout(Guid id, DateTimeOffset? atUtc, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("infrastructure:read");
        var at = atUtc ?? clock.GetUtcNow();
        Text.Utc(at);
        return await work.Read(async token =>
        {
            var rack = Flow.Found(await repo.Rack(id, token));
            await Zone(rack.ZoneId, actor, false, token);
            var zone = await zones.Read(rack.ZoneId, token);
            return await RackProjection.Layout(rack, repo, at, token, zone.IsPlacementAllowed, assets);
        }, ct);
    });
    public async Task<Result<CapacityDto>> Occupancy(Guid id, DateTimeOffset? atUtc, CancellationToken ct)
    {
        var layout = await Layout(id, atUtc, ct);
        return layout.IsSuccess ? Result<CapacityDto>.Success(layout.Value.Capacity) : Result<CapacityDto>.Failure(layout.Error!);
    }
    public Task<Result<Page<ReservationDto>>> Reservations(Guid rackId, int page, int size, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("infrastructure:read");
        Mapping.Page(Array.Empty<int>(), page, size);
        return await work.Read(async token =>
        {
            var rack = Flow.Found(await repo.Rack(rackId, token));
            await Zone(rack.ZoneId, actor, false, token);
            var selection = await repo.ReservationPage(rackId, null, page, size, token);
            return new Page<ReservationDto>(selection.Items.Select(x => x.Dto()).ToArray(), page, size, selection.Total);
        }, ct);
    });
    public Task<Result<Page<ReservationDto>>> OwnReservations(int page, int size, CancellationToken ct) => Flow.Run(async () =>
    {
        var tenantId = actors.Current.RequireTenant();
        Mapping.Page(Array.Empty<int>(), page, size);
        return await work.Read(async token =>
        {
            var selection = await repo.ReservationPage(null, tenantId, page, size, token);
            return new Page<ReservationDto>(selection.Items.Select(x => x.Dto()).ToArray(), page, size, selection.Total);
        }, ct);
    });
    public Task<Result<ReservationDto>> OwnReservation(Guid id, CancellationToken ct) => Flow.Run(async () =>
    {
        var tenantId = actors.Current.RequireTenant();
        return Flow.Found(await repo.OwnReservation(id, tenantId, ct)).Dto();
    });
    public Task<Result<ReservationDto>> Reserve(Guid rackId, ReservationInput input, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("infrastructure:manage");
        return await work.Write(actor, "racks.reserve", token => ReserveCore(rackId, input, actor, null, token), ct);
    });
    public Task<Result<ReservationDto>> ReserveOwn(OwnReservationInput input, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = actors.Current;
        var tenant = actor.RequireTenant();
        Flow.Require(await entitlements.CanReserve(tenant, input.RackId, ct), "RACK_ENTITLEMENT_DENIED", "Rack is not entitled for this tenant.", ErrorKind.Forbidden);
        return await work.Write(actor, "racks.reserve-own", token => ReserveCore(input.RackId, new(input.StartU, input.HeightU, input.FromUtc, input.UntilUtc, input.RequestKey), actor, tenant, token), ct);
    });
    private async Task<ReservationDto> ReserveCore(Guid rackId, ReservationInput input, Actor actor, Guid? tenantId, CancellationToken ct)
    {
        var rack = Flow.Found(await repo.Rack(rackId, ct), "RACK_NOT_FOUND");
        await Zone(rack.ZoneId, actor, false, ct);
        var window = new TimeWindow(input.FromUtc, input.UntilUtc);
        var key = Text.Required(input.RequestKey, 100);
        var existing = await repo.ReservationByKey(actor.Id, key, ct);
        if (existing is not null)
        {
            Flow.Require(existing.RackId == rackId && existing.StartU == input.StartU && existing.HeightU == input.HeightU && existing.FromUtc == window.FromUtc && existing.UntilUtc == window.UntilUtc && existing.TenantId == tenantId, "IDEMPOTENCY_KEY_REUSED", "Request key already identifies another operation.");
            return existing.Dto();
        }
        await OperationalRack(rackId, actor, ct);
        var range = new URange(input.StartU, input.HeightU, rack.HeightU);
        Flow.Require(window.UntilUtc > clock.GetUtcNow() && window.FromUtc >= clock.GetUtcNow().AddMinutes(-5), "RESERVATION_WINDOW_INVALID", "Reservation must begin now or in the future.", ErrorKind.Validation);
        var placements = await repo.Placements(rackId, ct);
        Flow.Require(!placements.Any(x => range.Overlaps(new(x.StartU, x.HeightU, rack.HeightU))), "RACK_POSITION_OCCUPIED", "Installed equipment occupies this position.");
        var reservations = await repo.Reservations(rackId, ct);
        Flow.Require(!reservations.Any(x => x.Status == ReservationStatus.Confirmed && range.Overlaps(new(x.StartU, x.HeightU, rack.HeightU)) && window.Overlaps(new(x.FromUtc, x.UntilUtc))), "RESERVATION_CONFLICT", "A reservation overlaps in U and time.");
        var reservation = new RackReservation(rackId, range, window, actor.Id, tenantId, key);
        repo.Add(reservation);
        return reservation.Dto();
    }
    public Task<Result<ReservationDto>> Cancel(Guid id, bool own, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = actors.Current;
        Guid? tenant = own ? actor.RequireTenant() : null;
        if (!own)
            actor.Require("infrastructure:manage");
        return await work.Write(actor, own ? "racks.cancel-own" : "racks.cancel", async token =>
        {
            var reservation = Flow.Found(own ? await repo.OwnReservation(id, tenant!.Value, token) : await repo.Reservation(id, token));
            var rack = Flow.Found(await repo.Rack(reservation.RackId, token));
            await Zone(rack.ZoneId, actor, false, token);
            reservation.Cancel();
            return reservation.Dto();
        }, ct);
    });
    public Task<Result<PlacementDto>> Install(Guid rackId, PlacementInput input, CancellationToken ct) => AdminWrite("racks.install", (actor, token) => InstallCore(rackId, input, actor, null, token), ct);
    public Task<Result<PlacementDto>> FulfilOwn(Guid reservationId, FulfilInput input, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = actors.Current;
        var tenant = actor.RequireTenant();
        return await work.Write(actor, "racks.fulfil-own", async token =>
        {
            var reservation = Flow.Found(await repo.OwnReservation(reservationId, tenant, token));
            Flow.Require(await entitlements.CanReserve(tenant, reservation.RackId, token), "RACK_ENTITLEMENT_DENIED", "Rack entitlement is missing.", ErrorKind.Forbidden);
            return await InstallCore(reservation.RackId, new(input.AssetId, reservation.StartU, reservation.Id), actor, tenant, token);
        }, ct);
    });
    private async Task<AssetPlacementContract> Asset(Guid assetId, Guid? tenantId, CancellationToken ct)
    {
        var asset = Flow.Found(await assets.Find(assetId, ct), "ASSET_NOT_FOUND");
        Flow.Require(asset.LifecycleStatus == "Installable", "ASSET_NOT_INSTALLABLE", "Asset is not installable.");
        if (tenantId.HasValue)
            Flow.Require(asset.OwnerTenantId == tenantId, "ASSET_SCOPE_DENIED", "Asset does not belong to this tenant.", ErrorKind.NotFound);
        return asset;
    }
    private async Task<PlacementDto> InstallCore(Guid rackId, PlacementInput input, Actor actor, Guid? tenantId, CancellationToken ct)
    {
        var rack = await OperationalRack(rackId, actor, ct);
        var zone = await Zone(rack.ZoneId, actor, true, ct);
        var asset = await Asset(input.AssetId, tenantId, ct);
        Flow.Require(asset.AllowedZonePurposes.Contains(zone.Purpose), "ZONE_PURPOSE_INCOMPATIBLE", "Asset is incompatible with zone purpose.");
        var range = new URange(input.StartU, asset.HeightU, rack.HeightU);
        var existing = await repo.PlacementByAsset(asset.AssetId, ct);
        if (existing is not null)
        {
            if (existing.RackId == rackId && existing.StartU == range.StartU && (!tenantId.HasValue || existing.TenantId == tenantId))
                return existing.Dto();
            throw new AppFault("ASSET_ALREADY_INSTALLED", "Asset already has a physical location.", ErrorKind.Conflict);
        }
        Flow.Require(asset.CanInstallNew, "ASSET_NOT_INSTALLABLE", "Only received equipment can create a new placement.");
        RackReservation? reservation = null;
        if (input.ReservationId.HasValue)
        {
            reservation = Flow.Found(tenantId.HasValue ? await repo.OwnReservation(input.ReservationId.Value, tenantId.Value, ct) : await repo.Reservation(input.ReservationId.Value, ct));
            Flow.Require(reservation.RackId == rackId && reservation.StartU == range.StartU && reservation.HeightU == range.HeightU, "RESERVATION_RANGE_MISMATCH", "Reservation must match rack and asset height.");
            Flow.Require(reservation.TenantId == asset.OwnerTenantId || reservation.OwnerScope == OwnerScope.Platform, "ASSET_SCOPE_DENIED", "Asset owner does not match the reservation.", ErrorKind.NotFound);
            reservation.Fulfil(clock.GetUtcNow());
        }
        var placements = await repo.Placements(rackId, ct);
        var reservations = await repo.Reservations(rackId, ct);
        ValidatePermanentClaim(rack, range, placements, reservations, null, reservation?.Id, clock.GetUtcNow());
        RackRules.CheckWeight(rack.WeightLimitKg, placements.Select(x => x.WeightKg), asset.WeightKg);
        var placement = new RackPlacement(rack.Id, asset.AssetId, range, asset.WeightKg, asset.OwnerTenantId, clock.GetUtcNow());
        repo.Add(placement);
        await lifecycle.Installed(asset.AssetId, actor, rack.Id, range.StartU, ct);
        return placement.Dto();
    }
    private static void ValidatePermanentClaim(Rack rack, URange range, IReadOnlyList<RackPlacement> placements, IReadOnlyList<RackReservation> reservations, Guid? excludePlacement, Guid? excludeReservation, DateTimeOffset now)
    {
        Flow.Require(!placements.Any(x => x.Id != excludePlacement && range.Overlaps(new(x.StartU, x.HeightU, rack.HeightU))), "RACK_POSITION_OCCUPIED", "Installed equipment occupies this position.");
        Flow.Require(!reservations.Any(x => x.Id != excludeReservation && x.Status == ReservationStatus.Confirmed && x.UntilUtc > now && range.Overlaps(new(x.StartU, x.HeightU, rack.HeightU))), "RESERVATION_CONFLICT", "Current or future reservations block this permanent placement.");
    }
    public Task<Result<PlacementDto>> Move(Guid id, MoveInput input, bool own, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = actors.Current;
        Guid? tenant = own ? actor.RequireTenant() : null;
        if (!own)
            actor.Require("infrastructure:manage");
        return await work.Write(actor, own ? "racks.move-own" : "racks.move", async token =>
        {
            var placement = Flow.Found(own ? await repo.OwnPlacement(id, tenant!.Value, token) : await repo.Placement(id, token));
            var source = Flow.Found(await repo.Rack(placement.RackId, token));
            await Zone(source.ZoneId, actor, false, token);
            if (tenant.HasValue)
                Flow.Require(await entitlements.CanReserve(tenant.Value, input.TargetRackId, token), "RACK_ENTITLEMENT_DENIED", "Target rack entitlement is missing.", ErrorKind.Forbidden);
            var target = await OperationalRack(input.TargetRackId, actor, token);
            var zone = await Zone(target.ZoneId, actor, true, token);
            var asset = await Asset(placement.AssetId, tenant, token);
            Flow.Require(asset.HeightU == placement.HeightU && asset.WeightKg == placement.WeightKg && asset.OwnerTenantId == placement.TenantId, "ASSET_SNAPSHOT_CHANGED", "Asset dimensions or ownership changed; reconcile the placement before moving.");
            Flow.Require(asset.AllowedZonePurposes.Contains(zone.Purpose), "ZONE_PURPOSE_INCOMPATIBLE", "Asset is incompatible with target zone.");
            if (placement.RackId == target.Id && placement.StartU == input.TargetStartU)
                return placement.Dto();
            var range = new URange(input.TargetStartU, placement.HeightU, target.HeightU);
            var placements = await repo.Placements(target.Id, token);
            var reservations = await repo.Reservations(target.Id, token);
            ValidatePermanentClaim(target, range, placements, reservations, placement.Id, null, clock.GetUtcNow());
            RackRules.CheckWeight(target.WeightLimitKg, placements.Where(x => x.Id != placement.Id).Select(x => x.WeightKg), asset.WeightKg);
            placement.Move(target.Id, range.StartU, target.HeightU);
            await lifecycle.Moved(asset.AssetId, actor, target.Id, range.StartU, token);
            return placement.Dto();
        }, ct);
    });
    public Task<Result<IReadOnlyList<SuggestionDto>>> Suggestions(Guid rackId, Guid assetId, CancellationToken ct) => Flow.Run<IReadOnlyList<SuggestionDto>>(async () =>
    {
        var actor = Require("infrastructure:manage");
        return await work.Read<IReadOnlyList<SuggestionDto>>(async token =>
        {
            var rack = await OperationalRack(rackId, actor, token);
            var zone = await Zone(rack.ZoneId, actor, true, token);
            var asset = await Asset(assetId, null, token);
            Flow.Require(asset.WeightKg.HasValue, "ASSET_WEIGHT_UNKNOWN", "Weight is required for ranked placement suggestions.", ErrorKind.Validation);
            Flow.Require(asset.AllowedZonePurposes.Contains(zone.Purpose), "ZONE_PURPOSE_INCOMPATIBLE", "Asset is incompatible with zone.");
            Flow.Require(await repo.PlacementByAsset(assetId, token) is null, "ASSET_ALREADY_INSTALLED", "Asset is already installed.");
            Flow.Require(asset.CanInstallNew, "ASSET_NOT_INSTALLABLE", "Only received equipment can be suggested for installation.");
            var placements = await repo.Placements(rackId, token);
            var reservations = await repo.Reservations(rackId, token);
            var now = clock.GetUtcNow();
            Flow.Require(placements.All(x => x.WeightKg.HasValue), "PLACEMENT_WEIGHT_UNKNOWN", "Existing placement mass is required for ranked suggestions.", ErrorKind.Unavailable);
            RackRules.CheckWeight(rack.WeightLimitKg, placements.Select(x => x.WeightKg), asset.WeightKg);
            var blocked = placements.Select(x => new URange(x.StartU, x.HeightU, rack.HeightU)).Concat(reservations.Where(x => x.Status == ReservationStatus.Confirmed && x.UntilUtc > now).Select(x => new URange(x.StartU, x.HeightU, rack.HeightU))).ToArray();
            var existing = placements.Select(x => (new URange(x.StartU, x.HeightU, rack.HeightU), x.WeightKg!.Value)).ToArray();
            return RackRules.RankPositions(rack.HeightU, asset.HeightU, asset.WeightKg!.Value, blocked, existing).Select(x => new SuggestionDto(x.StartU, x.HeightU, x.Score, x.Reason)).ToArray();
        }, ct);
    });
}
