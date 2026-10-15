using Pyxis.Domain.Assets;

namespace Pyxis.Application.Assets;

public interface IComponentStore
{
    Task<IReadOnlyList<AssetComponent>> Components(Guid assetId, CancellationToken ct);
    Task<AssetComponent?> Component(Guid id, Guid assetId, CancellationToken ct);

    void Add(AssetComponent component);
    void Remove(AssetComponent component);
}
