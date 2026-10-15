using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

public sealed class SiteOperationalPolicy(ISitesRepository repo) : ISiteOperationalPolicy
{
    public async Task<SiteReadContract> ByBuilding(Guid buildingId, CancellationToken ct)
    {
        var building = Flow.Found(await repo.Building(buildingId, ct), ErrorCodes.BuildingNotFound);
        var facility = Flow.Found(await repo.Facility(building.FacilityId, ct));
        var site = Flow.Found(await repo.Site(facility.SiteId, ct));
        var isOperational = site.Status == SiteStatus.Active && facility.IsActive && building.IsActive;
        return new(site.Id, building.Id, site.Status.ToString(), isOperational, site.Code, site.Name);
    }

    public async Task<IReadOnlyList<Guid>> BuildingIds(Guid siteId, CancellationToken ct)
    {
        Flow.Found(await repo.Site(siteId, ct));
        return await repo.BuildingIdsForSite(siteId, ct);
    }
}
