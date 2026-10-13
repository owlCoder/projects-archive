using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Assets;
using Pyxis.Domain.Spaces;
using Pyxis.Application.Racks;
namespace Pyxis.Application.Assets;

public sealed class AssetsService(IAssetsRepository repo, IActorContext actors, IUnitOfWork work,
    IPhysicalAssetLocations locations, AssetChanges changes, RacksService racks, TimeProvider clock)
{
    private Actor Require(string permission)
    {
        var actor = actors.Current;
        actor.Require(permission);
        return actor;
    }
    private Task<Result<AssetDto>> Write(Guid id, string action, Func<Asset, Actor, CancellationToken, Task> change, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("assets:manage");
        return await work.Write(actor, action, async token =>
        {
            var asset = Flow.Found(await repo.Asset(id, token), "ASSET_NOT_FOUND");
            await locations.Read(id, actor, token);
            await change(asset, actor, token);
            return asset.Dto();
        }, ct);
    });
    public Task<Result<Page<AssetDto>>> List(string? query, string? status, int page, int size, CancellationToken ct) => Flow.Run(async () =>
    {
        Require("assets:read");
        Mapping.Page(Array.Empty<int>(), page, size);
        var filter = string.IsNullOrWhiteSpace(status) ? (LifecycleStatus?)null : Text.EnumValue<LifecycleStatus>(status, "ASSET_STATUS_INVALID");
        Flow.Require(query is null || query.Length <= 200, "SEARCH_INVALID", "Search supports up to 200 characters.", ErrorKind.Validation);
        var result = await work.Read(token => repo.Search(query, filter, page, size, token), ct);
        return new Page<AssetDto>(result.Items.Select(x => x.Dto()).ToArray(), page, size, result.Total);
    });
    public Task<Result<AssetDetailDto>> Get(Guid id, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("assets:read");
        return await work.Read(async token => new AssetDetailDto(Flow.Found(await repo.Asset(id, token), "ASSET_NOT_FOUND").Dto(), await locations.Read(id, actor, token)), ct);
    });
    public Task<Result<Page<AssetChangeDto>>> History(Guid id, int page, int size, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("assets:read");
        Mapping.Page(Array.Empty<int>(), page, size);
        return await work.Read(async token =>
        {
            Flow.Found(await repo.Asset(id, token), "ASSET_NOT_FOUND");
            await locations.Read(id, actor, token);
            var result = await repo.History(id, page, size, token);
            return new Page<AssetChangeDto>(result.Items.Select(x => x.Dto()).ToArray(), page, size, result.Total);
        }, ct);
    });
    private Asset Create(AssetInput input)
    {
        Flow.Require(input.AllowedPurposes is { Length: >= 1 and <= 5 }, "ASSET_PURPOSE_INVALID", "Choose 1–5 supported zone purposes.", ErrorKind.Validation);
        var purposes = input.AllowedPurposes.Select(x => Text.EnumValue<Purpose>(x, "ASSET_PURPOSE_INVALID")).Distinct().Order().Select(x => x.ToString());
        return new(input.Code, input.Name, Text.EnumValue<AssetType>(input.Type, "ASSET_TYPE_INVALID"), input.SerialNumber, input.HeightU, input.WeightKg, string.Join(',', purposes), clock.GetUtcNow());
    }
    public Task<Result<AssetDto>> Receive(AssetInput input, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("assets:manage");
        return await work.Write(actor, "assets.receive", _ =>
        {
            var asset = Create(input);
            repo.Add(asset);
            changes.Record(asset, actor, "Received", asset.Status, "Equipment received into inventory.");
            return Task.FromResult(asset.Dto());
        }, ct);
    });
    public Task<Result<AssetImportDto>> Import(AssetImportInput input, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = Require("assets:manage");
        Flow.Require(input.Rows is { Length: >= 1 and <= 100 } && input.Rows.All(x => x is not null), "IMPORT_SIZE_INVALID", "Import requires 1–100 rows.", ErrorKind.Validation);
        return await work.Write(actor, "assets.import", _ =>
        {
            var assets = new List<Asset>();
            for (var i = 0; i < input.Rows.Length; i++)
            {
                try
                {
                    assets.Add(Create(input.Rows[i]));
                }
                catch (RuleViolation error) { throw new AppFault(error.Code, $"Row {i + 1}: {error.Message}", ErrorKind.Validation); }
            }
            Flow.Require(assets.Select(x => x.Code).Distinct().Count() == assets.Count, "ASSET_CODE_EXISTS", "Import contains duplicate asset codes.");
            var serials = assets.Where(x => x.SerialNumber is not null).Select(x => x.SerialNumber);
            Flow.Require(serials.Distinct().Count() == serials.Count(), "ASSET_SERIAL_EXISTS", "Import contains duplicate serial numbers.");
            foreach (var asset in assets)
            {
                repo.Add(asset);
                changes.Record(asset, actor, "Received", asset.Status, "Received via atomic bulk import.");
            }
            return Task.FromResult(new AssetImportDto(Guid.NewGuid(), assets.Count, assets.Select(x => x.Dto()).ToArray()));
        }, ct);
    });
    public Task<Result<AssetDto>> Update(Guid id, AssetUpdateInput input, CancellationToken ct) => Write(id, "assets.inventory.update", async (asset, actor, token) =>
    {
        var candidate = Create(input.Asset);
        var location = await locations.Read(id, actor, token);
        if (location is not null)
        {
            Flow.Require(candidate.HeightU == asset.HeightU && candidate.WeightKg == asset.WeightKg, "ASSET_DIMENSIONS_LOCKED", "Withdraw the device before changing its physical dimensions.");
            Flow.Require(candidate.AllowedPurposes.Split(',').Contains(location.ZonePurpose), "ZONE_PURPOSE_INCOMPATIBLE", "Installed equipment must remain compatible with its current zone.");
        }
        if ((await repo.Components(id, token)).Count > 0)
            Flow.Require(candidate.Type is AssetType.Server or AssetType.GpuServer, "COMPONENT_ASSET_TYPE_INVALID", "A component inventory requires a server type.");
        var before = asset.Status;
        asset.UpdateInventory(candidate.Code, candidate.Name, candidate.Type, candidate.SerialNumber, candidate.HeightU, candidate.WeightKg, candidate.AllowedPurposes, input.Version);
        changes.Record(asset, actor, "InventoryUpdated", before, "Inventory metadata updated; ownership and physical placement preserved.");
    }, ct);
    public Task<Result<AssetDto>> Status(Guid id, AssetStatusInput input, CancellationToken ct) => Write(id, "assets.status", async (asset, actor, token) =>
    {
        Flow.Require(!await repo.HasActiveRma(id, token), "ASSET_RMA_OPEN", "Complete the open RMA before changing operational status.");
        var location = await locations.Read(id, actor, token);
        var before = asset.Status;
        var next = Text.EnumValue<LifecycleStatus>(input.Status, "ASSET_STATUS_INVALID");
        Flow.Require(location is not null, "ASSET_LOCATION_REQUIRED", "A physical placement is required.");
        if (next == LifecycleStatus.Operational)
            Flow.Require(location?.IsOperational == true, "ASSET_LOCATION_INACTIVE", "Commissioning requires operational parent infrastructure.");
        asset.ChangeOperationalStatus(next, location is not null, input.Version);
        changes.Record(asset, actor, "StatusChanged", before, $"Operational status: {asset.Status}");
    }, ct);
    public Task<Result<AssetDto>> Retire(Guid id, AssetReasonInput input, CancellationToken ct) => Write(id, "assets.retire", async (asset, actor, token) =>
    {
        var reason = Text.Required(input.Reason, 2000);
        Flow.Require(!await repo.HasActiveRma(id, token), "ASSET_RMA_OPEN", "Complete the open RMA before withdrawal.");
        var before = asset.Status;
        asset.Retire(input.Version);
        await locations.Release(id, actor, token);
        changes.Record(asset, actor, "Retired", before, reason);
    }, ct);
    public Task<Result<AssetDto>> Decommission(Guid id, AssetReasonInput input, CancellationToken ct) => Write(id, "assets.decommission", (asset, actor, _) =>
    {
        var reason = Text.Required(input.Reason, 2000);
        var before = asset.Status;
        asset.Decommission(input.Version);
        changes.Record(asset, actor, "Decommissioned", before, reason);
        return Task.CompletedTask;
    }, ct);
    public async Task<Result<PlacementDto>> Install(Guid id, AssetInstallInput input, CancellationToken ct)
    {
        try
        {
            Require("assets:manage");
        }
        catch (AppFault e) { return Result<PlacementDto>.Failure(e.Error); }
        return await racks.Install(input.RackId, new(id, input.StartU, input.ReservationId), ct);
    }
    public async Task<Result<PlacementDto>> Move(Guid id, MoveInput input, CancellationToken ct)
    {
        try
        {
            var actor = Require("assets:manage");
            var location = Flow.Found(await locations.Read(id, actor, ct), "ASSET_LOCATION_REQUIRED");
            return await racks.Move(location.PlacementId, input, false, ct);
        }
        catch (AppFault e) { return Result<PlacementDto>.Failure(e.Error); }
    }
}
