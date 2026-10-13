using Pyxis.Domain.Spaces;
using Pyxis.Contracts;
namespace Pyxis.Application.Spaces;

public interface ISpacesRepository
{
    Task<Room?> Room(Guid id, CancellationToken ct);
    Task<List<Room>> Rooms(Guid buildingId, CancellationToken ct);
    Task<Zone?> Zone(Guid id, CancellationToken ct);
    Task<List<Zone>> Zones(Guid roomId, CancellationToken ct);
    Task<List<Guid>> ZoneIdsForBuildings(IReadOnlyList<Guid> buildingIds, CancellationToken ct);
    Task<ExpansionPlan?> Expansion(Guid id, CancellationToken ct);
    Task<List<ExpansionPlan>> Expansions(Guid buildingId, CancellationToken ct);
    void Add(Room room);
    void Add(Zone zone);
    void Add(ExpansionPlan plan);
}
public interface IZonePlacementPolicy
{
    Task<ZoneReadContract> Read(Guid zoneId, CancellationToken ct);
    Task<IReadOnlyList<Guid>> ZoneIdsForSite(Guid siteId, CancellationToken ct);
}
public interface IZoneInventoryReader
{
    Task<ZoneInventoryDto> Read(Guid zoneId, int page, int size, CancellationToken ct);
}
