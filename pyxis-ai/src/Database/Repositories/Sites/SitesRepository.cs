using Microsoft.EntityFrameworkCore;
using Pyxis.Application.Sites;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Sites;

namespace Pyxis.Database.Sites;

public sealed class SitesRepository(PyxisDbContext db) : ISitesRepository
{
    public Task<List<Site>> ListSites(CancellationToken ct) => db.Sites.ToListAsync(ct);

    public Task<Site?> Site(Guid id, CancellationToken ct) => db.Sites.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<Region?> Region(Guid id, CancellationToken ct) => db.Regions.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<List<Region>> Regions(CancellationToken ct) => db.Regions.ToListAsync(ct);

    public Task<Facility?> Facility(Guid id, CancellationToken ct) => db.Facilities.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<List<Facility>> Facilities(Guid siteId, CancellationToken ct) =>
        db.Facilities.Where(x => x.SiteId == siteId).OrderBy(x => x.Code).ToListAsync(ct);

    public Task<Building?> Building(Guid id, CancellationToken ct) => db.Buildings.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<List<Building>> Buildings(Guid facilityId, CancellationToken ct) =>
        db.Buildings.Where(x => x.FacilityId == facilityId).OrderBy(x => x.Code).ToListAsync(ct);

    public Task<List<Guid>> BuildingIdsForSite(Guid siteId, CancellationToken ct) =>
        (from building in db.Buildings
         join facility in db.Facilities on building.FacilityId equals facility.Id
         where facility.SiteId == siteId
         select building.Id).ToListAsync(ct);

    public Task<List<Responsibility>> Responsibles(Guid siteId, CancellationToken ct) =>
        db.Responsibles.Where(x => x.SiteId == siteId).ToListAsync(ct);

    public Task<List<ContinuityPlan>> Plans(Guid siteId, CancellationToken ct) =>
        db.ContinuityPlans.Where(x => x.SiteId == siteId).ToListAsync(ct);

    public void Add(Site site) => db.Sites.Add(site);

    public void Add(Region region) => db.Regions.Add(region);

    public void Add(Facility facility) => db.Facilities.Add(facility);

    public void Add(Building building) => db.Buildings.Add(building);

    public void Add(ContinuityPlan plan) => db.ContinuityPlans.Add(plan);

    public void ReplaceResponsibles(IReadOnlyList<Responsibility> current, IReadOnlyList<Responsibility> replacement)
    {
        db.Responsibles.RemoveRange(current);
        db.Responsibles.AddRange(replacement);
    }

    public void Delete(Site site) => db.Sites.Remove(site);

    public void Delete(Region region) => db.Regions.Remove(region);
}
