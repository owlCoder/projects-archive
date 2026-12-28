using Pyxis.Domain.Racks;

namespace Pyxis.Application.Racks;

public interface IPlacementStore
{
    Task<RackPlacement?> Placement(Guid id, CancellationToken ct);
    Task<RackPlacement?> OwnPlacement(Guid id, Guid tenantId, CancellationToken ct);
    Task<RackPlacement?> PlacementByAsset(Guid assetId, CancellationToken ct);
    Task<List<RackPlacement>> Placements(Guid rackId, CancellationToken ct);

    void Add(RackPlacement placement);
    void Remove(RackPlacement placement);
}
