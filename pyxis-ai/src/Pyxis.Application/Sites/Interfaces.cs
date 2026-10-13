using Pyxis.Domain.Sites;
using Pyxis.Contracts;
namespace Pyxis.Application.Sites;

public interface ISitesRepository
{
    Task<List<Site>> ListSites(CancellationToken ct);
    Task<Site?> Site(Guid id, CancellationToken ct);
    Task<Region?> Region(Guid id, CancellationToken ct);
    Task<List<Region>> Regions(CancellationToken ct);
    Task<Facility?> Facility(Guid id, CancellationToken ct);
    Task<List<Facility>> Facilities(Guid siteId, CancellationToken ct);
    Task<Building?> Building(Guid id, CancellationToken ct);
    Task<List<Building>> Buildings(Guid facilityId, CancellationToken ct);
    Task<List<Guid>> BuildingIdsForSite(Guid siteId, CancellationToken ct);
    Task<List<Responsibility>> Responsibles(Guid siteId, CancellationToken ct);
    Task<List<ContinuityPlan>> Plans(Guid siteId, CancellationToken ct);
    void Add(Site site);
    void Add(Region region);
    void Add(Facility facility);
    void Add(Building building);
    void Add(ContinuityPlan plan);
    void ReplaceResponsibles(Guid siteId, IReadOnlyList<Responsibility> current, IReadOnlyList<Responsibility> replacement);
    void Delete(Site site);
    void Delete(Region region);
}
public interface ISiteOperationalPolicy
{
    Task<SiteReadContract> ByBuilding(Guid buildingId, CancellationToken ct);
    Task<IReadOnlyList<Guid>> BuildingIds(Guid siteId, CancellationToken ct);
}
public interface ISiteCapacityReader
{
    Task<CapacityDto> Read(Guid siteId, DateTimeOffset atUtc, CancellationToken ct);
}
