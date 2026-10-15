using Pyxis.Application.Racks;
using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Assets;
using Pyxis.Domain.Security;

namespace Pyxis.Application.Assets;

// The equipment inventory: search, detail, history, intake and metadata corrections.
public sealed class AssetsService(
    IAssetsRepository repo, AssetAccess access, AssetChanges changes, IAssetCatalogPort catalog, UseCases useCases, TimeProvider clock)
{
    private const int MaxSearchLength = 200;
    private const int MaxImportRows = 100;

    public Task<Result<Page<AssetDto>>> List(string? query, string? status, int page, int size, CancellationToken ct) =>
        useCases.Read(Permissions.AssetsRead, async (_, token) =>
        {
            Paging.Validate(page, size);
            LifecycleStatus? filter = string.IsNullOrWhiteSpace(status)
                ? null
                : Text.EnumValue<LifecycleStatus>(status, ErrorCodes.AssetStatusInvalid);
            Flow.Require(
                query is null || query.Length <= MaxSearchLength,
                ErrorCodes.SearchInvalid, "Search supports up to 200 characters.", ErrorKind.Validation);
            return (await repo.Search(query, filter, page, size, token)).Map(x => x.Dto());
        }, ct);

    public Task<Result<AssetDetailDto>> Get(Guid id, CancellationToken ct) =>
        useCases.Read(Permissions.AssetsRead, async (actor, token) =>
        {
            var (asset, location) = await access.Visible(id, actor, token);
            return new AssetDetailDto(asset.Dto(), location);
        }, ct);

    public Task<Result<Page<AssetChangeDto>>> History(Guid id, int page, int size, CancellationToken ct) =>
        useCases.Read(Permissions.AssetsRead, async (actor, token) =>
        {
            Paging.Validate(page, size);
            await access.Visible(id, actor, token);
            return (await repo.History(id, page, size, token)).Map(x => x.Dto());
        }, ct);

    // Placement candidates for the install form; it exposes placement facts, so it needs both scopes.
    public Task<Result<IReadOnlyList<AssetPlacementContract>>> PlacementCatalog(CancellationToken ct) =>
        useCases.Read<IReadOnlyList<AssetPlacementContract>>(Permissions.InfrastructureRead, async (actor, token) =>
        {
            actor.Require(Permissions.AssetsRead);
            var assets = await repo.Search(null, null, 1, Paging.MaxPageSize, token);
            var entries = new List<AssetPlacementContract>();
            foreach (var asset in assets.Items)
            {
                var entry = await catalog.Find(asset.Id, token);
                if (entry is not null)
                    entries.Add(entry);
            }
            return entries;
        }, ct);

    public Task<Result<AssetDto>> Receive(AssetInput input, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.Received, (actor, _) =>
        {
            var asset = input.ToAsset(clock.GetUtcNow());
            repo.Add(asset);
            changes.Record(asset, actor, AssetChangeActions.Received, asset.Status, "Equipment received into inventory.");
            return Task.FromResult(asset.Dto());
        }, ct);

    // All rows are validated before the first insert, and the unit of work commits them together or not at all.
    public Task<Result<AssetImportDto>> Import(AssetImportInput input, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.Imported, (actor, _) =>
        {
            Flow.Require(
                input.Rows is { Length: >= 1 and <= MaxImportRows } && input.Rows.All(x => x is not null),
                ErrorCodes.ImportSizeInvalid, "Import requires 1–100 rows.", ErrorKind.Validation);
            var assets = input.Rows.Select(ToAssetFromRow).ToArray();
            RequireDistinct(assets.Select(x => x.Code), ErrorCodes.AssetCodeExists, "Import contains duplicate asset codes.");
            RequireDistinct(
                assets.Where(x => x.SerialNumber is not null).Select(x => x.SerialNumber!),
                ErrorCodes.AssetSerialExists, "Import contains duplicate serial numbers.");
            foreach (var asset in assets)
            {
                repo.Add(asset);
                changes.Record(asset, actor, AssetChangeActions.Received, asset.Status, "Received via atomic bulk import.");
            }
            return Task.FromResult(new AssetImportDto(Guid.NewGuid(), assets.Length, assets.Select(x => x.Dto()).ToArray()));
        }, ct);

    public Task<Result<AssetDto>> Update(Guid id, AssetUpdateInput input, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.InventoryUpdated, async (actor, token) =>
        {
            var (asset, location) = await access.Visible(id, actor, token);
            var candidate = input.Asset.ToAsset(asset.ReceivedAtUtc);
            if (location is not null)
            {
                // The rack holds a snapshot of height and mass; changing them here would silently invalidate it.
                Flow.Require(
                    candidate.HeightU == asset.HeightU && candidate.WeightKg == asset.WeightKg,
                    ErrorCodes.AssetDimensionsLocked, "Withdraw the device before changing its physical dimensions.");
                Flow.Require(
                    candidate.AllowsPurpose(location.ZonePurpose),
                    ErrorCodes.ZonePurposeIncompatible, "Installed equipment must remain compatible with its current zone.");
            }
            if ((await repo.Components(id, token)).Count > 0)
                Flow.Require(candidate.IsServer, ErrorCodes.ComponentAssetTypeInvalid, "A component inventory requires a server type.");
            var before = asset.Status;
            asset.UpdateInventory(candidate, input.Version);
            changes.Record(
                asset, actor, AssetChangeActions.InventoryUpdated, before,
                "Inventory metadata updated; ownership and physical placement preserved.");
            return asset.Dto();
        }, ct);

    private Asset ToAssetFromRow(AssetInput row, int index)
    {
        try
        {
            return row.ToAsset(clock.GetUtcNow());
        }
        catch (RuleViolation violation)
        {
            throw new AppFault(violation.Code, $"Row {index + 1}: {violation.Message}", ErrorKind.Validation);
        }
    }

    private static void RequireDistinct(IEnumerable<string> values, string code, string message)
    {
        var all = values.ToArray();
        Flow.Require(all.Distinct().Count() == all.Length, code, message);
    }
}
