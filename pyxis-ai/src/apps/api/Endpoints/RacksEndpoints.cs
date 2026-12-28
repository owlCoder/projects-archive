using Pyxis.Api.Http;
using Pyxis.Application.Racks;
using Pyxis.Contracts;

namespace Pyxis.Api.Endpoints;

public static class RacksEndpoints
{
    public static void MapRacks(this RouteGroupBuilder api)
    {
        api.MapGet("/zones/{id:guid}/racks", async (RacksService racks, Guid id, CancellationToken ct) =>
            (await racks.List(id, ct)).Http()).Produces<IReadOnlyList<RackDto>>();
        api.MapPost("/zones/{id:guid}/racks", async (RacksService racks, Guid id, RackInput input, CancellationToken ct) =>
            (await racks.Create(id, input, ct)).Http()).Produces<RackDto>();
        api.MapGet("/racks/{id:guid}", async (RacksService racks, Guid id, CancellationToken ct) =>
            (await racks.Get(id, ct)).Http()).Produces<RackDto>();
        api.MapPut("/racks/{id:guid}", async (RacksService racks, Guid id, RackInput input, CancellationToken ct) =>
            (await racks.Update(id, input, ct)).Http()).Produces<RackDto>();
        api.MapPost("/racks/{id:guid}/activate", async (RacksService racks, Guid id, VersionInput input, CancellationToken ct) =>
            (await racks.SetActive(id, true, input.Version, ct)).Http()).Produces<RackDto>();
        api.MapPost("/racks/{id:guid}/deactivate", async (RacksService racks, Guid id, VersionInput input, CancellationToken ct) =>
            (await racks.SetActive(id, false, input.Version, ct)).Http()).Produces<RackDto>();
        api.MapGet("/racks/{id:guid}/layout", async (RacksService racks, Guid id, DateTimeOffset? atUtc, CancellationToken ct) =>
            (await racks.Layout(id, atUtc, ct)).Http()).Produces<RackLayoutDto>();
        api.MapGet("/racks/{id:guid}/occupancy", async (RacksService racks, Guid id, DateTimeOffset? atUtc, CancellationToken ct) =>
            (await racks.Occupancy(id, atUtc, ct)).Http()).Produces<CapacityDto>();

        api.MapGet("/racks/{id:guid}/reservations", async (ReservationsService reservations, Guid id, int? page, int? pageSize, CancellationToken ct) =>
            (await reservations.ForRack(id, page ?? PageDefaults.FirstPage, pageSize ?? PageDefaults.PageSize, ct)).Http())
            .Produces<Page<ReservationDto>>();
        api.MapPost("/racks/{id:guid}/reservations", async (ReservationsService reservations, Guid id, ReservationInput input, CancellationToken ct) =>
            (await reservations.Reserve(id, input, ct)).Http()).Produces<ReservationDto>();
        api.MapPost("/rack-reservations/{id:guid}/cancel", async (ReservationsService reservations, Guid id, CancellationToken ct) =>
            (await reservations.Cancel(id, ct)).Http()).Produces<ReservationDto>();

        api.MapPost("/racks/{id:guid}/placements", async (PlacementsService placements, Guid id, PlacementInput input, CancellationToken ct) =>
            (await placements.Install(id, input, ct)).Http()).Produces<PlacementDto>();
        api.MapPost("/rack-placements/{id:guid}/move", async (PlacementsService placements, Guid id, MoveInput input, CancellationToken ct) =>
            (await placements.Move(id, input, ct)).Http()).Produces<PlacementDto>();
        api.MapGet("/racks/{id:guid}/placement-suggestions", async (PlacementsService placements, Guid id, Guid assetId, CancellationToken ct) =>
            (await placements.Suggestions(id, assetId, ct)).Http()).Produces<IReadOnlyList<SuggestionDto>>();

        // "/my" routes act on the caller's own tenant, taken from the verified principal; they accept no tenant parameter.
        api.MapGet("/my/rack-reservations", async (ReservationsService reservations, int? page, int? pageSize, CancellationToken ct) =>
            (await reservations.ListOwn(page ?? PageDefaults.FirstPage, pageSize ?? PageDefaults.PageSize, ct)).Http())
            .Produces<Page<ReservationDto>>();
        api.MapPost("/my/rack-reservations", async (ReservationsService reservations, OwnReservationInput input, CancellationToken ct) =>
            (await reservations.ReserveOwn(input, ct)).Http()).Produces<ReservationDto>();
        api.MapGet("/my/rack-reservations/{id:guid}", async (ReservationsService reservations, Guid id, CancellationToken ct) =>
            (await reservations.GetOwn(id, ct)).Http()).Produces<ReservationDto>();
        api.MapPost("/my/rack-reservations/{id:guid}/cancel", async (ReservationsService reservations, Guid id, CancellationToken ct) =>
            (await reservations.CancelOwn(id, ct)).Http()).Produces<ReservationDto>();
        api.MapPost("/my/rack-reservations/{id:guid}/fulfil", async (PlacementsService placements, Guid id, FulfilInput input, CancellationToken ct) =>
            (await placements.FulfilOwn(id, input, ct)).Http()).Produces<PlacementDto>();
        api.MapPost("/my/rack-placements/{id:guid}/move", async (PlacementsService placements, Guid id, MoveInput input, CancellationToken ct) =>
            (await placements.MoveOwn(id, input, ct)).Http()).Produces<PlacementDto>();
    }
}
