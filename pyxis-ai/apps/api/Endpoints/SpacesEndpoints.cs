using Pyxis.Contracts;
using Pyxis.Application.Spaces;
namespace Pyxis.Api.Endpoints;

public static class SpacesEndpoints
{
    public static void MapSpaces(this RouteGroupBuilder api)
    {
        api.MapGet("/buildings/{id:guid}/rooms", async (SpacesService s, Guid id, CancellationToken ct) => (await s.Rooms(id, ct)).Http()).Produces<IReadOnlyList<RoomDto>>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPost("/buildings/{id:guid}/rooms", async (SpacesService s, Guid id, RoomInput input, CancellationToken ct) => (await s.AddRoom(id, input, ct)).Http()).Produces<RoomDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapGet("/rooms/{id:guid}", async (SpacesService s, Guid id, CancellationToken ct) => (await s.GetRoom(id, ct)).Http()).Produces<RoomDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPut("/rooms/{id:guid}", async (SpacesService s, Guid id, RoomInput input, CancellationToken ct) => (await s.UpdateRoom(id, input, ct)).Http()).Produces<RoomDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapGet("/rooms/{id:guid}/zones", async (SpacesService s, Guid id, CancellationToken ct) => (await s.Zones(id, ct)).Http()).Produces<IReadOnlyList<ZoneDto>>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPost("/rooms/{id:guid}/zones", async (SpacesService s, Guid id, ZoneCreateInput input, CancellationToken ct) => (await s.AddZone(id, input, ct)).Http()).Produces<ZoneDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapGet("/zones/{id:guid}", async (SpacesService s, Guid id, CancellationToken ct) => (await s.GetZone(id, ct)).Http()).Produces<ZoneDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPut("/zones/{id:guid}", async (SpacesService s, Guid id, ZoneInput input, CancellationToken ct) => (await s.UpdateZone(id, input, ct)).Http()).Produces<ZoneDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPut("/zones/{id:guid}/aisle-labels", async (SpacesService s, Guid id, AisleInput input, CancellationToken ct) => (await s.Aisle(id, input, ct)).Http()).Produces<ZoneDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPut("/zones/{id:guid}/access-policy", async (SpacesService s, Guid id, AccessInput input, CancellationToken ct) => (await s.Access(id, input, ct)).Http()).Produces<ZoneDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPost("/zones/{id:guid}/activate", async (SpacesService s, Guid id, VersionInput input, CancellationToken ct) => (await s.ZoneStatus(id, true, input.Version, ct)).Http()).Produces<ZoneDto>();
        api.MapPost("/zones/{id:guid}/deactivate", async (SpacesService s, Guid id, VersionInput input, CancellationToken ct) => (await s.ZoneStatus(id, false, input.Version, ct)).Http()).Produces<ZoneDto>();
        api.MapGet("/zones/{id:guid}/inventory", async (SpacesService s, Guid id, int? page, int? pageSize, CancellationToken ct) => (await s.Inventory(id, page ?? 1, pageSize ?? 50, ct)).Http()).Produces<ZoneInventoryDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapGet("/buildings/{id:guid}/expansion-plans", async (SpacesService s, Guid id, CancellationToken ct) => (await s.Expansions(id, ct)).Http()).Produces<IReadOnlyList<ExpansionDto>>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPost("/buildings/{id:guid}/expansion-plans", async (SpacesService s, Guid id, ExpansionInput input, CancellationToken ct) => (await s.AddExpansion(id, input, ct)).Http()).Produces<ExpansionDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPost("/expansion-plans/{id:guid}/approve", async (SpacesService s, Guid id, CancellationToken ct) => (await s.Approve(id, ct)).Http()).Produces<ExpansionDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPost("/expansion-plans/{id:guid}/apply", async (SpacesService s, Guid id, CancellationToken ct) => (await s.Apply(id, ct)).Http()).Produces<ExpansionDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPost("/rooms/{id:guid}/activate", async (SpacesService s, Guid id, VersionInput input, CancellationToken ct) => (await s.RoomStatus(id, true, input.Version, ct)).Http()).Produces<RoomDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
        api.MapPost("/rooms/{id:guid}/deactivate", async (SpacesService s, Guid id, VersionInput input, CancellationToken ct) => (await s.RoomStatus(id, false, input.Version, ct)).Http()).Produces<RoomDto>().ProducesProblem(422).ProducesProblem(403).ProducesProblem(404).ProducesProblem(409).ProducesProblem(503);
    }
}
