using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Spaces;
using Pyxis.Application.Sites;
namespace Pyxis.Application.Spaces;

public sealed class SpacesService(ISpacesRepository repo, ISiteOperationalPolicy sites, IZonePlacementPolicy zones, IZoneInventoryReader inventory, IActorContext actors, IUnitOfWork work, TimeProvider clock)
{
    private Actor Require(string permission)
    {
        var actor = actors.Current;
        actor.Require(permission);
        return actor;
    }
    private Task<Result<T>> Write<T>(string action, Func<Actor, CancellationToken, Task<T>> change, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("infrastructure:manage");
        return await work.Write(actor, action, token => change(actor, token), ct);
    });
    private async Task RequireBuilding(Guid id, CancellationToken ct)
    {
        var parent = await sites.ByBuilding(id, ct);
        Flow.Require(parent.IsPlacementAllowed, "SITE_CLOSED", "Parent site is not operational.");
    }
    private static void ZoneAccess(Actor actor, Zone zone) => actor.ZoneAccess(zone.AccessClass.ToString(), zone.RequiredPermission, zone.AllowedRoles);
    public Task<Result<IReadOnlyList<RoomDto>>> Rooms(Guid id, CancellationToken ct) => Flow.Run<IReadOnlyList<RoomDto>>(async () =>
    {
        Require("infrastructure:read");
        await sites.ByBuilding(id, ct);
        return (await repo.Rooms(id, ct)).Select(x => x.Dto()).ToArray();
    });
    public Task<Result<RoomDto>> GetRoom(Guid id, CancellationToken ct) => Flow.Run(async () =>
    {
        Require("infrastructure:read");
        var room = Flow.Found(await repo.Room(id, ct));
        await sites.ByBuilding(room.BuildingId, ct);
        return room.Dto();
    });
    public Task<Result<RoomDto>> AddRoom(Guid buildingId, RoomInput input, CancellationToken ct) => Write("rooms.create", async (_, token) =>
    {
        await RequireBuilding(buildingId, token);
        var room = new Room(buildingId, input.Code, input.Name);
        repo.Add(room);
        return room.Dto();
    }, ct);
    public Task<Result<RoomDto>> UpdateRoom(Guid id, RoomInput input, CancellationToken ct) => Write("rooms.update", async (_, token) =>
    {
        var room = Flow.Found(await repo.Room(id, token));
        await sites.ByBuilding(room.BuildingId, token);
        room.Update(input.Code, input.Name, input.Version);
        return room.Dto();
    }, ct);
    public Task<Result<RoomDto>> RoomStatus(Guid id, bool active, long version, CancellationToken ct) => Write("rooms.status", async (_, token) =>
    {
        var room = Flow.Found(await repo.Room(id, token));
        if (active)
            await RequireBuilding(room.BuildingId, token);
        room.SetActive(active, version);
        return room.Dto();
    }, ct);
    public Task<Result<IReadOnlyList<ZoneDto>>> Zones(Guid id, CancellationToken ct) => Flow.Run<IReadOnlyList<ZoneDto>>(async () =>
    {
        var actor = Require("infrastructure:read");
        var room = Flow.Found(await repo.Room(id, ct));
        await sites.ByBuilding(room.BuildingId, ct);
        return (await repo.Zones(id, ct)).Where(x => CanRead(actor, x)).Select(x => x.Dto()).ToArray();
    });
    private static bool CanRead(Actor actor, Zone zone)
    {
        try
        {
            ZoneAccess(actor, zone);
            return true;
        }
        catch (AppFault) { return false; }
    }
    public Task<Result<ZoneDto>> GetZone(Guid id, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("infrastructure:read");
        var zone = Flow.Found(await repo.Zone(id, ct));
        ZoneAccess(actor, zone);
        await zones.Read(id, ct);
        return zone.Dto();
    });
    public Task<Result<ZoneDto>> AddZone(Guid roomId, ZoneCreateInput input, CancellationToken ct) => Write("zones.create", async (_, token) =>
    {
        var room = Flow.Found(await repo.Room(roomId, token));
        await RequireBuilding(room.BuildingId, token);
        Flow.Require(room.IsActive, "ROOM_INACTIVE", "Room is inactive.");
        var zone = new Zone(roomId, input.Code, input.Name, Text.EnumValue<Purpose>(input.Purpose, "ZONE_PURPOSE_INVALID"));
        repo.Add(zone);
        return zone.Dto();
    }, ct);
    public Task<Result<ZoneDto>> UpdateZone(Guid id, ZoneInput input, CancellationToken ct) => Write("zones.update", async (actor, token) =>
    {
        var zone = Flow.Found(await repo.Zone(id, token));
        ZoneAccess(actor, zone);
        await zones.Read(id, token);
        var purpose = Text.EnumValue<Purpose>(input.Purpose, "ZONE_PURPOSE_INVALID");
        if (purpose != zone.Purpose)
        {
            var current = await inventory.Read(id, token);
            Flow.Require(current.DataCompleteness == "Complete", "INVENTORY_UNAVAILABLE", "Cannot validate existing assets.", ErrorKind.Unavailable);
            Flow.Require(current.Assets.All(x => x.AllowedZonePurposes.Contains(purpose.ToString())), "ZONE_PURPOSE_INCOMPATIBLE", "Existing assets are incompatible with this purpose.");
        }
        var limits = new EnvironmentLimits(input.TemperatureMinC, input.TemperatureMaxC, input.HumidityMinPct, input.HumidityMaxPct);
        zone.Update(input.Name, purpose, input.EnvironmentalClass, limits, input.Version);
        return zone.Dto();
    }, ct);
    public Task<Result<ZoneDto>> Aisle(Guid id, AisleInput input, CancellationToken ct) => Write("zones.aisle", async (actor, token) =>
    {
        var zone = Flow.Found(await repo.Zone(id, token));
        ZoneAccess(actor, zone);
        await zones.Read(id, token);
        zone.SetAisle(Text.EnumValue<Domain.Spaces.Aisle>(input.Aisle, "AISLE_INVALID"), input.Version);
        return zone.Dto();
    }, ct);
    public Task<Result<ZoneDto>> Access(Guid id, AccessInput input, CancellationToken ct) => Write("zones.access", async (actor, token) =>
    {
        var zone = Flow.Found(await repo.Zone(id, token));
        ZoneAccess(actor, zone);
        actor.Require("zone:restricted:manage");
        await zones.Read(id, token);
        var value = Text.EnumValue<AccessClass>(input.AccessClass, "ACCESS_CLASS_INVALID");
        var roles = input.AllowedRoles.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        Flow.Require(roles.Length <= 10 && roles.All(x => x is "InfrastructureAdmin" or "Operator"), "ACCESS_POLICY_INVALID", "Allowed roles must be InfrastructureAdmin or Operator.", ErrorKind.Validation);
        Flow.Require(value == AccessClass.Open || roles.Length == 0 || roles.Contains("InfrastructureAdmin"), "ACCESS_POLICY_LOCKOUT", "A restricted role policy must retain InfrastructureAdmin access.", ErrorKind.Validation);
        zone.SetAccess(value, string.Join(',', roles.Distinct().Order()), input.Version);
        return zone.Dto();
    }, ct);
    public Task<Result<ZoneDto>> ZoneStatus(Guid id, bool active, long version, CancellationToken ct) => Write("zones.status", async (actor, token) =>
    {
        var zone = Flow.Found(await repo.Zone(id, token));
        ZoneAccess(actor, zone);
        var room = Flow.Found(await repo.Room(zone.RoomId, token));
        if (active)
        {
            await RequireBuilding(room.BuildingId, token);
            Flow.Require(room.IsActive, "ROOM_INACTIVE", "Room is inactive.");
        }
        zone.SetActive(active, version);
        return zone.Dto();
    }, ct);
    public Task<Result<ZoneInventoryDto>> Inventory(Guid id, int page, int size, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("infrastructure:read");
        var zone = Flow.Found(await repo.Zone(id, ct));
        ZoneAccess(actor, zone);
        await zones.Read(id, ct);
        return await work.Read(async token =>
        {
            var data = await inventory.Read(id, token);
            var racks = Mapping.Page(data.Racks.OrderBy(x => x.Code), page, size);
            var ids = racks.Items.Select(x => x.Id).ToHashSet();
            var placements = data.Placements.Where(x => ids.Contains(x.RackId)).ToArray();
            var assetIds = placements.Select(x => x.AssetId).ToHashSet();
            return new ZoneInventoryDto(racks.Items, placements, data.Assets.Where(x => assetIds.Contains(x.AssetId)).ToArray(), data.DataCompleteness, page, size, data.DataCompleteness == "NotAvailable" ? null : racks.Total);
        }, ct);
    });
    public Task<Result<IReadOnlyList<ExpansionDto>>> Expansions(Guid buildingId, CancellationToken ct) => Flow.Run<IReadOnlyList<ExpansionDto>>(async () =>
    {
        Require("infrastructure:read");
        await sites.ByBuilding(buildingId, ct);
        return (await repo.Expansions(buildingId, ct)).Select(x => x.Dto()).ToArray();
    });
    public Task<Result<ExpansionDto>> AddExpansion(Guid buildingId, ExpansionInput input, CancellationToken ct) => Write("expansions.create", async (_, token) =>
    {
        await RequireBuilding(buildingId, token);
        Flow.Require(input.TargetUtc > clock.GetUtcNow(), "EXPANSION_TARGET_INVALID", "Target must be in the future.", ErrorKind.Validation);
        var plan = new ExpansionPlan(buildingId, input.RoomCode, input.RoomName, input.ZoneCode, input.ZoneName, Text.EnumValue<Purpose>(input.Purpose, "ZONE_PURPOSE_INVALID"), input.AreaM2, input.TargetUtc);
        repo.Add(plan);
        return plan.Dto();
    }, ct);
    public Task<Result<ExpansionDto>> Approve(Guid id, CancellationToken ct) => Write("expansions.approve", async (_, token) =>
    {
        var plan = Flow.Found(await repo.Expansion(id, token));
        await RequireBuilding(plan.BuildingId, token);
        plan.Approve();
        return plan.Dto();
    }, ct);
    public Task<Result<ExpansionDto>> Apply(Guid id, CancellationToken ct) => Write("expansions.apply", async (_, token) =>
    {
        var plan = Flow.Found(await repo.Expansion(id, token));
        if (plan.Status == ExpansionStatus.Applied)
            return plan.Dto();
        await RequireBuilding(plan.BuildingId, token);
        Flow.Require(plan.Status == ExpansionStatus.Approved, "EXPANSION_NOT_APPROVED", "Approve before applying.");
        var room = new Room(plan.BuildingId, plan.RoomCode, plan.RoomName);
        var zone = new Zone(room.Id, plan.ZoneCode, plan.ZoneName, plan.Purpose);
        repo.Add(room);
        repo.Add(zone);
        plan.Apply(room.Id);
        return plan.Dto();
    }, ct);
}
public sealed class ZonePlacementPolicy(ISpacesRepository repo, ISiteOperationalPolicy sites) : IZonePlacementPolicy
{
    public async Task<ZoneReadContract> Read(Guid zoneId, CancellationToken ct)
    {
        var zone = Flow.Found(await repo.Zone(zoneId, ct), "ZONE_NOT_FOUND");
        var room = Flow.Found(await repo.Room(zone.RoomId, ct));
        var site = await sites.ByBuilding(room.BuildingId, ct);
        var code = !site.IsPlacementAllowed ? "SITE_CLOSED" : !room.IsActive ? "ROOM_INACTIVE" : !zone.IsActive ? "ZONE_INACTIVE" : "";
        return new(zone.Id, room.Id, site.SiteId, zone.Purpose.ToString(), code.Length == 0, code, zone.AccessClass.ToString(), zone.RequiredPermission, zone.AllowedRoles, site.SiteCode, zone.Code, zone.Name);
    }
    public async Task<IReadOnlyList<Guid>> ZoneIdsForSite(Guid siteId, CancellationToken ct) => await repo.ZoneIdsForBuildings(await sites.BuildingIds(siteId, ct), ct);
}
