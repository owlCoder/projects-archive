using Pyxis.Contracts;
using Pyxis.Domain.Racks;

namespace Pyxis.Application.Racks;

public interface IRackStore
{
    Task<Rack?> Rack(Guid id, CancellationToken ct);
    Task<List<Rack>> Racks(Guid zoneId, CancellationToken ct);
    Task<List<Rack>> RacksForZones(IReadOnlyList<Guid> zoneIds, CancellationToken ct);
    Task<Page<Rack>> RackPage(Guid zoneId, int page, int size, CancellationToken ct);
    Task<List<Rack>> ActiveRacks(int page, int size, CancellationToken ct);

    void Add(Rack rack);
}
