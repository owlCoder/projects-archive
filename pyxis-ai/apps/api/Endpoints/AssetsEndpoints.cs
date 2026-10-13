using Pyxis.Api.Http;
using Pyxis.Application.Assets;
using Pyxis.Application.Racks;
using Pyxis.Contracts;

namespace Pyxis.Api.Endpoints;

public static class AssetsEndpoints
{
    public static void MapAssets(this RouteGroupBuilder api)
    {
        api.MapGet("/assets", async (AssetsService assets, string? q, string? status, int? page, int? pageSize, CancellationToken ct) =>
            (await assets.List(q, status, page ?? PageDefaults.FirstPage, pageSize ?? PageDefaults.PageSize, ct)).Http())
            .Produces<Page<AssetDto>>();
        api.MapPost("/assets", async (AssetsService assets, AssetInput input, CancellationToken ct) =>
            (await assets.Receive(input, ct)).Http()).Produces<AssetDto>();
        api.MapPost("/assets/import", async (AssetsService assets, AssetImportInput input, CancellationToken ct) =>
            (await assets.Import(input, ct)).Http()).Produces<AssetImportDto>();
        api.MapGet("/assets/placement-catalog", async (AssetsService assets, CancellationToken ct) =>
            (await assets.PlacementCatalog(ct)).Http()).Produces<IReadOnlyList<AssetPlacementContract>>();
        api.MapGet("/assets/placement-targets", async (RacksService racks, CancellationToken ct) =>
            (await racks.PlacementTargets(ct)).Http()).Produces<IReadOnlyList<PlacementTargetDto>>();
        api.MapGet("/assets/{id:guid}", async (AssetsService assets, Guid id, CancellationToken ct) =>
            (await assets.Get(id, ct)).Http()).Produces<AssetDetailDto>();
        api.MapPut("/assets/{id:guid}", async (AssetsService assets, Guid id, AssetUpdateInput input, CancellationToken ct) =>
            (await assets.Update(id, input, ct)).Http()).Produces<AssetDto>();
        api.MapGet("/assets/{id:guid}/history", async (AssetsService assets, Guid id, int? page, int? pageSize, CancellationToken ct) =>
            (await assets.History(id, page ?? PageDefaults.FirstPage, pageSize ?? PageDefaults.PageSize, ct)).Http())
            .Produces<Page<AssetChangeDto>>();

        api.MapPut("/assets/{id:guid}/status", async (AssetLifecycleService lifecycle, Guid id, AssetStatusInput input, CancellationToken ct) =>
            (await lifecycle.ChangeStatus(id, input, ct)).Http()).Produces<AssetDto>();
        api.MapPost("/assets/{id:guid}/install", async (AssetLifecycleService lifecycle, Guid id, AssetInstallInput input, CancellationToken ct) =>
            (await lifecycle.Install(id, input, ct)).Http()).Produces<PlacementDto>();
        api.MapPost("/assets/{id:guid}/move", async (AssetLifecycleService lifecycle, Guid id, MoveInput input, CancellationToken ct) =>
            (await lifecycle.Move(id, input, ct)).Http()).Produces<PlacementDto>();
        api.MapPost("/assets/{id:guid}/retire", async (AssetLifecycleService lifecycle, Guid id, AssetReasonInput input, CancellationToken ct) =>
            (await lifecycle.Retire(id, input, ct)).Http()).Produces<AssetDto>();
        api.MapPost("/assets/{id:guid}/decommission", async (AssetLifecycleService lifecycle, Guid id, AssetReasonInput input, CancellationToken ct) =>
            (await lifecycle.Decommission(id, input, ct)).Http()).Produces<AssetDto>();

        api.MapGet("/assets/{id:guid}/components", async (ComponentsService components, Guid id, CancellationToken ct) =>
            (await components.List(id, ct)).Http()).Produces<IReadOnlyList<ComponentDto>>();
        api.MapPost("/assets/{id:guid}/components", async (ComponentsService components, Guid id, ComponentInput input, CancellationToken ct) =>
            (await components.Add(id, input, ct)).Http()).Produces<ComponentDto>();
        api.MapDelete("/assets/{id:guid}/components/{componentId:guid}", async (ComponentsService components, Guid id, Guid componentId, CancellationToken ct) =>
            (await components.Remove(id, componentId, ct)).Http()).Produces<bool>();

        api.MapGet("/assets/{id:guid}/rmas", async (RmaService rmas, Guid id, int? page, int? pageSize, CancellationToken ct) =>
            (await rmas.List(id, page ?? PageDefaults.FirstPage, pageSize ?? PageDefaults.RmaPageSize, ct)).Http())
            .Produces<Page<RmaDto>>();
        api.MapPost("/assets/{id:guid}/rmas", async (RmaService rmas, Guid id, RmaInput input, CancellationToken ct) =>
            (await rmas.Open(id, input, ct)).Http()).Produces<RmaDto>();
        api.MapPost("/rmas/{id:guid}/ship", async (RmaService rmas, Guid id, VersionInput input, CancellationToken ct) =>
            (await rmas.Ship(id, input.Version, ct)).Http()).Produces<RmaDto>();
        api.MapPost("/rmas/{id:guid}/resolve", async (RmaService rmas, Guid id, RmaResolutionInput input, CancellationToken ct) =>
            (await rmas.Resolve(id, input, ct)).Http()).Produces<RmaDto>();
    }
}
