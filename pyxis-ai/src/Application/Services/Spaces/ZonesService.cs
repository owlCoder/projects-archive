using Pyxis.Application.Sites;
using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Security;
using Pyxis.Domain.Spaces;

namespace Pyxis.Application.Spaces;

public sealed class ZonesService(
    ISpacesRepository repo, ISiteOperationalPolicy sites, IZonePlacementPolicy zones, IZoneInventoryReader inventory, UseCases useCases)
{
    public Task<Result<IReadOnlyList<ZoneDto>>> List(Guid roomId, CancellationToken ct) =>
        useCases.Read<IReadOnlyList<ZoneDto>>(Permissions.InfrastructureRead, async (actor, token) =>
        {
            var room = Flow.Found(await repo.Room(roomId, token));
            await sites.ByBuilding(room.BuildingId, token);
            return (await repo.Zones(roomId, token)).Where(actor.CanAccess).Select(x => x.Dto()).ToArray();
        }, ct);

    public Task<Result<ZoneDto>> Get(Guid id, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (actor, token) => (await AccessibleZone(id, actor, token)).Dto(), ct);

    public Task<Result<ZoneInventoryDto>> Inventory(Guid id, int page, int size, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (actor, token) =>
        {
            Paging.Validate(page, size);
            await AccessibleZone(id, actor, token);
            return await inventory.Read(id, page, size, token);
        }, ct);

    public Task<Result<ZoneDto>> Add(Guid roomId, ZoneCreateInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.ZoneCreated, async (_, token) =>
        {
            var room = await OperationalRoom(roomId, token);
            var zone = new Zone(room.Id, input.Code, input.Name, ParsePurpose(input.Purpose));
            repo.Add(zone);
            return zone.Dto();
        }, ct);

    public Task<Result<ZoneDto>> Update(Guid id, ZoneInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.ZoneUpdated, async (actor, token) =>
        {
            var zone = await AccessibleZone(id, actor, token);
            var purpose = ParsePurpose(input.Purpose);
            if (purpose != zone.Purpose)
                await RequireInstalledAssetsAllow(id, purpose, token);
            var limits = new EnvironmentLimits(input.TemperatureMinC, input.TemperatureMaxC, input.HumidityMinPct, input.HumidityMaxPct);
            zone.Update(input.Name, purpose, input.EnvironmentalClass, limits, input.Version);
            return zone.Dto();
        }, ct);

    public Task<Result<ZoneDto>> SetAisle(Guid id, AisleInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.ZoneAisleChanged, async (actor, token) =>
        {
            var zone = await AccessibleZone(id, actor, token);
            zone.SetAisle(Text.EnumValue<Aisle>(input.Aisle, ErrorCodes.AisleInvalid), input.Version);
            return zone.Dto();
        }, ct);

    public Task<Result<ZoneDto>> SetAccess(Guid id, AccessInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.ZoneAccessChanged, async (actor, token) =>
        {
            var zone = Flow.Found(await repo.Zone(id, token));
            actor.RequireAccess(zone);
            actor.Require(Permissions.ZoneRestrictedManage);
            await zones.Read(id, token);
            var accessClass = Text.EnumValue<AccessClass>(input.AccessClass, ErrorCodes.AccessClassInvalid);
            zone.SetAccess(new ZoneAccessPolicy(accessClass, ZoneAccessPolicy.ParseRoles(input.AllowedRoles)), input.Version);
            return zone.Dto();
        }, ct);

    public Task<Result<ZoneDto>> SetActive(Guid id, bool active, long version, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.ZoneStatusChanged, async (actor, token) =>
        {
            var zone = Flow.Found(await repo.Zone(id, token));
            actor.RequireAccess(zone);
            if (active)
                await OperationalRoom(zone.RoomId, token);
            else
                Flow.Found(await repo.Room(zone.RoomId, token));
            zone.SetActive(active, version);
            return zone.Dto();
        }, ct);

    // Access is decided first so a restricted zone never reveals whether its parents exist.
    private async Task<Zone> AccessibleZone(Guid id, Actor actor, CancellationToken ct)
    {
        var zone = Flow.Found(await repo.Zone(id, ct));
        actor.RequireAccess(zone);
        await zones.Read(id, ct);
        return zone;
    }

    private async Task<Room> OperationalRoom(Guid roomId, CancellationToken ct)
    {
        var room = Flow.Found(await repo.Room(roomId, ct));
        await sites.RequireOperationalBuilding(room.BuildingId, ct);
        Flow.Require(room.IsActive, ErrorCodes.RoomInactive, "Room is inactive.");
        return room;
    }

    // Walks every rack page; an incomplete inventory blocks the change instead of being treated as empty.
    private async Task RequireInstalledAssetsAllow(Guid zoneId, Purpose purpose, CancellationToken ct)
    {
        for (var page = 1; ; page++)
        {
            var current = await inventory.Read(zoneId, page, Paging.MaxPageSize, ct);
            Flow.Require(
                current.DataCompleteness == DataCompleteness.Complete && current.TotalRacks.HasValue,
                ErrorCodes.InventoryUnavailable, "Cannot validate existing assets.", ErrorKind.Unavailable);
            Flow.Require(
                current.Assets.All(x => x.AllowedZonePurposes.Contains(purpose.ToString())),
                ErrorCodes.ZonePurposeIncompatible, "Existing assets are incompatible with this purpose.");
            if ((long)page * Paging.MaxPageSize >= current.TotalRacks!.Value)
                return;
        }
    }

    private static Purpose ParsePurpose(string value) => Text.EnumValue<Purpose>(value, ErrorCodes.ZonePurposeInvalid);
}
