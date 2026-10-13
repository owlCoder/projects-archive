using Pyxis.Api.Http;
using Pyxis.Application.Spaces;
using Pyxis.Contracts;

namespace Pyxis.Api.Endpoints;

public static class SpacesEndpoints
{
    public static void MapSpaces(this RouteGroupBuilder api)
    {
        api.MapGet("/buildings/{id:guid}/rooms", async (RoomsService rooms, Guid id, CancellationToken ct) =>
            (await rooms.List(id, ct)).Http()).Produces<IReadOnlyList<RoomDto>>();
        api.MapPost("/buildings/{id:guid}/rooms", async (RoomsService rooms, Guid id, RoomInput input, CancellationToken ct) =>
            (await rooms.Add(id, input, ct)).Http()).Produces<RoomDto>();
        api.MapGet("/rooms/{id:guid}", async (RoomsService rooms, Guid id, CancellationToken ct) =>
            (await rooms.Get(id, ct)).Http()).Produces<RoomDto>();
        api.MapPut("/rooms/{id:guid}", async (RoomsService rooms, Guid id, RoomInput input, CancellationToken ct) =>
            (await rooms.Update(id, input, ct)).Http()).Produces<RoomDto>();
        api.MapPost("/rooms/{id:guid}/activate", async (RoomsService rooms, Guid id, VersionInput input, CancellationToken ct) =>
            (await rooms.SetActive(id, true, input.Version, ct)).Http()).Produces<RoomDto>();
        api.MapPost("/rooms/{id:guid}/deactivate", async (RoomsService rooms, Guid id, VersionInput input, CancellationToken ct) =>
            (await rooms.SetActive(id, false, input.Version, ct)).Http()).Produces<RoomDto>();

        api.MapGet("/rooms/{id:guid}/zones", async (ZonesService zones, Guid id, CancellationToken ct) =>
            (await zones.List(id, ct)).Http()).Produces<IReadOnlyList<ZoneDto>>();
        api.MapPost("/rooms/{id:guid}/zones", async (ZonesService zones, Guid id, ZoneCreateInput input, CancellationToken ct) =>
            (await zones.Add(id, input, ct)).Http()).Produces<ZoneDto>();
        api.MapGet("/zones/{id:guid}", async (ZonesService zones, Guid id, CancellationToken ct) =>
            (await zones.Get(id, ct)).Http()).Produces<ZoneDto>();
        api.MapPut("/zones/{id:guid}", async (ZonesService zones, Guid id, ZoneInput input, CancellationToken ct) =>
            (await zones.Update(id, input, ct)).Http()).Produces<ZoneDto>();
        api.MapPut("/zones/{id:guid}/aisle-labels", async (ZonesService zones, Guid id, AisleInput input, CancellationToken ct) =>
            (await zones.SetAisle(id, input, ct)).Http()).Produces<ZoneDto>();
        api.MapPut("/zones/{id:guid}/access-policy", async (ZonesService zones, Guid id, AccessInput input, CancellationToken ct) =>
            (await zones.SetAccess(id, input, ct)).Http()).Produces<ZoneDto>();
        api.MapPost("/zones/{id:guid}/activate", async (ZonesService zones, Guid id, VersionInput input, CancellationToken ct) =>
            (await zones.SetActive(id, true, input.Version, ct)).Http()).Produces<ZoneDto>();
        api.MapPost("/zones/{id:guid}/deactivate", async (ZonesService zones, Guid id, VersionInput input, CancellationToken ct) =>
            (await zones.SetActive(id, false, input.Version, ct)).Http()).Produces<ZoneDto>();
        api.MapGet("/zones/{id:guid}/inventory", async (ZonesService zones, Guid id, int? page, int? pageSize, CancellationToken ct) =>
            (await zones.Inventory(id, page ?? PageDefaults.FirstPage, pageSize ?? PageDefaults.PageSize, ct)).Http())
            .Produces<ZoneInventoryDto>();

        api.MapGet("/buildings/{id:guid}/expansion-plans", async (ExpansionPlansService plans, Guid id, CancellationToken ct) =>
            (await plans.List(id, ct)).Http()).Produces<IReadOnlyList<ExpansionDto>>();
        api.MapPost("/buildings/{id:guid}/expansion-plans", async (ExpansionPlansService plans, Guid id, ExpansionInput input, CancellationToken ct) =>
            (await plans.Add(id, input, ct)).Http()).Produces<ExpansionDto>();
        api.MapPost("/expansion-plans/{id:guid}/approve", async (ExpansionPlansService plans, Guid id, CancellationToken ct) =>
            (await plans.Approve(id, ct)).Http()).Produces<ExpansionDto>();
        api.MapPost("/expansion-plans/{id:guid}/apply", async (ExpansionPlansService plans, Guid id, CancellationToken ct) =>
            (await plans.Apply(id, ct)).Http()).Produces<ExpansionDto>();
    }
}
