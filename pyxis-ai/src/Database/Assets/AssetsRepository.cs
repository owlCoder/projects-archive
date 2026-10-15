using Microsoft.EntityFrameworkCore;
using Pyxis.Application.Assets;
using Pyxis.Contracts;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Assets;

namespace Pyxis.Database.Assets;

public sealed class AssetsRepository(PyxisDbContext db) : IAssetsRepository
{
    public Task<Asset?> Asset(Guid id, CancellationToken ct) => db.Assets.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<Page<Asset>> Search(string? query, LifecycleStatus? status, int page, int size, CancellationToken ct)
    {
        var assets = db.Assets.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(query))
        {
            var term = query.Trim().ToLowerInvariant();
            assets = assets.Where(x =>
                x.Code.ToLower().Contains(term)
                || x.Name.ToLower().Contains(term)
                || x.SerialNumber != null && x.SerialNumber.ToLower().Contains(term));
        }
        if (status.HasValue)
            assets = assets.Where(x => x.Status == status);
        return assets.OrderBy(x => x.Code).ToPage(page, size, ct);
    }

    public Task<Page<AssetChange>> History(Guid assetId, int page, int size, CancellationToken ct) =>
        db.AssetChanges.AsNoTracking().Where(x => x.AssetId == assetId)
            .OrderByDescending(x => x.AtUtc).ThenBy(x => x.Id)
            .ToPage(page, size, ct);

    public async Task<IReadOnlyList<AssetComponent>> Components(Guid assetId, CancellationToken ct) =>
        await db.AssetComponents.Where(x => x.AssetId == assetId).OrderBy(x => x.Slot).ToListAsync(ct);

    public Task<AssetComponent?> Component(Guid id, Guid assetId, CancellationToken ct) =>
        db.AssetComponents.FirstOrDefaultAsync(x => x.Id == id && x.AssetId == assetId, ct);

    public Task<RmaCase?> Rma(Guid id, CancellationToken ct) => db.RmaCases.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<Page<RmaCase>> Rmas(Guid assetId, int page, int size, CancellationToken ct) =>
        db.RmaCases.Where(x => x.AssetId == assetId)
            .OrderByDescending(x => x.OpenedAtUtc).ThenBy(x => x.Id)
            .ToPage(page, size, ct);

    public Task<bool> HasActiveRma(Guid assetId, CancellationToken ct) =>
        db.RmaCases.AnyAsync(x => x.AssetId == assetId && x.Status != RmaStatus.Resolved, ct);

    public void Add(Asset asset) => db.Assets.Add(asset);

    public void Add(AssetComponent component) => db.AssetComponents.Add(component);

    public void Add(RmaCase rma) => db.RmaCases.Add(rma);

    public void Add(AssetChange change) => db.AssetChanges.Add(change);

    public void Remove(AssetComponent component) => db.AssetComponents.Remove(component);
}
