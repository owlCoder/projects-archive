using Microsoft.EntityFrameworkCore;
using Pyxis.Domain.Sites;
using Pyxis.Database.Persistence;
using Pyxis.Application.Sites;
namespace Pyxis.Database.Sites;

public sealed class SitesRepository(PyxisDbContext db) : ISitesRepository
{
    public Task<List<Site>> ListSites(CancellationToken ct) => db.Sites.ToListAsync(ct);
    public Task<Site?> Site(Guid id, CancellationToken ct) => db.Sites.FirstOrDefaultAsync(x => x.Id == id, ct);
    public Task<Region?> Region(Guid id, CancellationToken ct) => db.Regions.FirstOrDefaultAsync(x => x.Id == id, ct);
    public Task<List<Region>> Regions(CancellationToken ct) => db.Regions.ToListAsync(ct);
    public Task<Facility?> Facility(Guid id, CancellationToken ct) => db.Facilities.FirstOrDefaultAsync(x => x.Id == id, ct);
    public Task<List<Facility>> Facilities(Guid id, CancellationToken ct) => db.Facilities.Where(x => x.SiteId == id).OrderBy(x => x.Code).ToListAsync(ct);
    public Task<Building?> Building(Guid id, CancellationToken ct) => db.Buildings.FirstOrDefaultAsync(x => x.Id == id, ct);
    public Task<List<Building>> Buildings(Guid id, CancellationToken ct) => db.Buildings.Where(x => x.FacilityId == id).OrderBy(x => x.Code).ToListAsync(ct);
    public Task<List<Guid>> BuildingIdsForSite(Guid siteId, CancellationToken ct) => (from b in db.Buildings join f in db.Facilities on b.FacilityId equals f.Id where f.SiteId == siteId select b.Id).ToListAsync(ct);
    public Task<List<Responsibility>> Responsibles(Guid id, CancellationToken ct) => db.Responsibles.Where(x => x.SiteId == id).ToListAsync(ct);
    public Task<List<ContinuityPlan>> Plans(Guid id, CancellationToken ct) => db.ContinuityPlans.Where(x => x.SiteId == id).ToListAsync(ct);
    public void Add(Site value) => db.Sites.Add(value);
    public void Add(Region value) => db.Regions.Add(value);
    public void Add(Facility value) => db.Facilities.Add(value);
    public void Add(Building value) => db.Buildings.Add(value);
    public void Add(ContinuityPlan value) => db.ContinuityPlans.Add(value);
    public void ReplaceResponsibles(Guid id, IReadOnlyList<Responsibility> current, IReadOnlyList<Responsibility> replacement)
    {
        db.Responsibles.RemoveRange(current);
        db.Responsibles.AddRange(replacement);
    }
    public void Delete(Site value) => db.Sites.Remove(value);
    public void Delete(Region value) => db.Regions.Remove(value);
}
