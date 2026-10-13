using Microsoft.EntityFrameworkCore;
using Pyxis.Application.Assets;
using Pyxis.Contracts;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Assets;
namespace Pyxis.Database.Assets;

public sealed class AssetsRepository(PyxisDbContext db) : IAssetsRepository
{
    public Task<Asset?> Asset(Guid id, CancellationToken ct) => db.Assets.FirstOrDefaultAsync(x => x.Id == id, ct);
    public async Task<Page<Asset>> Search(string? query, LifecycleStatus? status, int page, int size, CancellationToken ct)
    {
        var source = db.Assets.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query))
        {
            var term = query.Trim().ToLowerInvariant();
            source = source.Where(x => x.Code.ToLower().Contains(term) || x.Name.ToLower().Contains(term) || x.SerialNumber != null && x.SerialNumber.ToLower().Contains(term));
        }
        if (status.HasValue)
            source = source.Where(x => x.Status == status);
        var total = await source.CountAsync(ct);
        return new(await source.OrderBy(x => x.Code).Skip((page - 1) * size).Take(size).ToListAsync(ct), page, size, total);
    }
    public async Task<Page<AssetChange>> History(Guid id, int page, int size, CancellationToken ct)
    {
        var source = db.AssetChanges.AsNoTracking().Where(x => x.AssetId == id);
        var total = await source.CountAsync(ct);
        return new(await source.OrderByDescending(x => x.AtUtc).ThenBy(x => x.Id).Skip((page - 1) * size).Take(size).ToListAsync(ct), page, size, total);
    }
    public async Task<IReadOnlyList<AssetComponent>> Components(Guid id, CancellationToken ct) => await db.AssetComponents.Where(x => x.AssetId == id).OrderBy(x => x.Slot).ToListAsync(ct);
    public Task<AssetComponent?> Component(Guid id, Guid assetId, CancellationToken ct) => db.AssetComponents.FirstOrDefaultAsync(x => x.Id == id && x.AssetId == assetId, ct);
    public async Task<Page<RmaCase>> Rmas(Guid id, int page, int size, CancellationToken ct)
    {
        var source = db.RmaCases.Where(x => x.AssetId == id);
        var count = await source.CountAsync(ct);
        return new(await source.OrderByDescending(x => x.OpenedAtUtc).ThenBy(x => x.Id).Skip((page - 1) * size).Take(size).ToListAsync(ct), page, size, count);
    }
    public Task<bool> HasActiveRma(Guid id, CancellationToken ct) => db.RmaCases.AnyAsync(x => x.AssetId == id && x.Status != RmaStatus.Resolved, ct);
    public Task<RmaCase?> Rma(Guid id, CancellationToken ct) => db.RmaCases.FirstOrDefaultAsync(x => x.Id == id, ct);
    public void Add(Asset x) => db.Assets.Add(x);
    public void Add(AssetComponent x) => db.AssetComponents.Add(x);
    public void Add(RmaCase x) => db.RmaCases.Add(x);
    public void Add(AssetChange x) => db.AssetChanges.Add(x);
    public void Remove(AssetComponent x) => db.AssetComponents.Remove(x);
}
