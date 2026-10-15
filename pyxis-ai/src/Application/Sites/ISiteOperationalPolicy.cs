using Pyxis.Contracts;

namespace Pyxis.Application.Sites;

// What other modules may know about a site: whether the hierarchy above a building is operational.
public interface ISiteOperationalPolicy
{
    Task<SiteReadContract> ByBuilding(Guid buildingId, CancellationToken ct);
    Task<IReadOnlyList<Guid>> BuildingIds(Guid siteId, CancellationToken ct);
}
