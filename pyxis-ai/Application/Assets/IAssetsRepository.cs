using Pyxis.Contracts;
using Pyxis.Domain.Assets;

namespace Pyxis.Application.Assets;

public interface IAssetsRepository
{
    Task<Asset?> Asset(Guid id, CancellationToken ct);
    Task<Page<Asset>> Search(string? query, LifecycleStatus? status, int page, int size, CancellationToken ct);
    Task<Page<AssetChange>> History(Guid assetId, int page, int size, CancellationToken ct);

    Task<IReadOnlyList<AssetComponent>> Components(Guid assetId, CancellationToken ct);
    Task<AssetComponent?> Component(Guid id, Guid assetId, CancellationToken ct);

    Task<RmaCase?> Rma(Guid id, CancellationToken ct);
    Task<Page<RmaCase>> Rmas(Guid assetId, int page, int size, CancellationToken ct);
    Task<bool> HasActiveRma(Guid assetId, CancellationToken ct);

    void Add(Asset asset);
    void Add(AssetComponent component);
    void Add(RmaCase rma);
    void Add(AssetChange change);
    void Remove(AssetComponent component);
}
