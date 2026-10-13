using Pyxis.Application.Assets;
using Pyxis.Contracts;
namespace Pyxis.Api.Endpoints;

public static class AssetsEndpoints
{
    public static void MapAssets(this RouteGroupBuilder api)
    {
        api.MapGet("/assets/placement-targets", async (Pyxis.Application.Racks.RacksService s, CancellationToken ct) => (await s.Targets(ct)).Http()).Produces<IReadOnlyList<PlacementTargetDto>>();
        api.MapGet("/assets", async (AssetsService s, string? q, string? status, int? page, int? pageSize, CancellationToken ct) => (await s.List(q, status, page ?? 1, pageSize ?? 50, ct)).Http()).Produces<Page<AssetDto>>();
        api.MapPost("/assets", async (AssetsService s, AssetInput input, CancellationToken ct) => (await s.Receive(input, ct)).Http()).Produces<AssetDto>();
        api.MapPost("/assets/import", async (AssetsService s, AssetImportInput input, CancellationToken ct) => (await s.Import(input, ct)).Http()).Produces<AssetImportDto>();
        api.MapGet("/assets/{id:guid}", async (AssetsService s, Guid id, CancellationToken ct) => (await s.Get(id, ct)).Http()).Produces<AssetDetailDto>();
        api.MapGet("/assets/{id:guid}/history", async (AssetsService s, Guid id, int? page, int? pageSize, CancellationToken ct) => (await s.History(id, page ?? 1, pageSize ?? 50, ct)).Http()).Produces<Page<AssetChangeDto>>();
        api.MapPut("/assets/{id:guid}", async (AssetsService s, Guid id, AssetUpdateInput input, CancellationToken ct) => (await s.Update(id, input, ct)).Http()).Produces<AssetDto>();
        api.MapPut("/assets/{id:guid}/status", async (AssetsService s, Guid id, AssetStatusInput input, CancellationToken ct) => (await s.Status(id, input, ct)).Http()).Produces<AssetDto>();
        api.MapPost("/assets/{id:guid}/install", async (AssetsService s, Guid id, AssetInstallInput input, CancellationToken ct) => (await s.Install(id, input, ct)).Http()).Produces<PlacementDto>();
        api.MapPost("/assets/{id:guid}/move", async (AssetsService s, Guid id, MoveInput input, CancellationToken ct) => (await s.Move(id, input, ct)).Http()).Produces<PlacementDto>();
        api.MapPost("/assets/{id:guid}/retire", async (AssetsService s, Guid id, AssetReasonInput input, CancellationToken ct) => (await s.Retire(id, input, ct)).Http()).Produces<AssetDto>();
        api.MapPost("/assets/{id:guid}/decommission", async (AssetsService s, Guid id, AssetReasonInput input, CancellationToken ct) => (await s.Decommission(id, input, ct)).Http()).Produces<AssetDto>();
        api.MapGet("/assets/{id:guid}/components", async (ComponentsService s, Guid id, CancellationToken ct) => (await s.List(id, ct)).Http()).Produces<IReadOnlyList<ComponentDto>>();
        api.MapPost("/assets/{id:guid}/components", async (ComponentsService s, Guid id, ComponentInput input, CancellationToken ct) => (await s.Add(id, input, ct)).Http()).Produces<ComponentDto>();
        api.MapDelete("/assets/{id:guid}/components/{componentId:guid}", async (ComponentsService s, Guid id, Guid componentId, CancellationToken ct) => (await s.Remove(id, componentId, ct)).Http()).Produces<bool>();
        api.MapGet("/assets/{id:guid}/rmas", async (RmaService s, Guid id, int? page, int? pageSize, CancellationToken ct) => (await s.List(id, page ?? 1, pageSize ?? 25, ct)).Http()).Produces<Page<RmaDto>>();
        api.MapPost("/assets/{id:guid}/rmas", async (RmaService s, Guid id, RmaInput input, CancellationToken ct) => (await s.Open(id, input, ct)).Http()).Produces<RmaDto>();
        api.MapPost("/rmas/{id:guid}/ship", async (RmaService s, Guid id, VersionInput input, CancellationToken ct) => (await s.Ship(id, input.Version, ct)).Http()).Produces<RmaDto>();
        api.MapPost("/rmas/{id:guid}/resolve", async (RmaService s, Guid id, RmaResolutionInput input, CancellationToken ct) => (await s.Resolve(id, input, ct)).Http()).Produces<RmaDto>();
    }
}
