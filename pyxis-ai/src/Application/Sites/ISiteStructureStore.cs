using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

public interface ISiteStructureStore
{
    Task<Facility?> Facility(Guid id, CancellationToken ct);
    Task<List<Facility>> Facilities(Guid siteId, CancellationToken ct);
    Task<Building?> Building(Guid id, CancellationToken ct);
    Task<List<Building>> Buildings(Guid facilityId, CancellationToken ct);
    Task<List<Guid>> BuildingIdsForSite(Guid siteId, CancellationToken ct);

    void Add(Facility facility);
    void Add(Building building);
}
