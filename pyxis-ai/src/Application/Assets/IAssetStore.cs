using Pyxis.Contracts;
using Pyxis.Domain.Assets;

namespace Pyxis.Application.Assets;

public interface IAssetStore
{
    Task<Asset?> Asset(Guid id, CancellationToken ct);
    Task<Page<Asset>> Search(string? query, LifecycleStatus? status, int page, int size, CancellationToken ct);
    Task<Page<AssetChange>> History(Guid assetId, int page, int size, CancellationToken ct);

    void Add(Asset asset);
    void Add(AssetChange change);
}
