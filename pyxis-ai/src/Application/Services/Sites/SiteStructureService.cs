using Pyxis.Contracts;
using Pyxis.Domain.Security;
using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

// Facilities and buildings: the physical hierarchy directly under a site.
public sealed class SiteStructureService(ISitesRepository repo, UseCases useCases)
{
    public Task<Result<IReadOnlyList<FacilityDto>>> Facilities(Guid siteId, CancellationToken ct) =>
        useCases.Read<IReadOnlyList<FacilityDto>>(Permissions.InfrastructureRead, async (_, token) =>
        {
            Flow.Found(await repo.Site(siteId, token));
            return (await repo.Facilities(siteId, token)).Select(x => x.Dto()).ToArray();
        }, ct);

    public Task<Result<FacilityDto>> GetFacility(Guid id, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (_, token) => (await FacilityWithSite(id, token)).Dto(), ct);

    public Task<Result<FacilityDto>> AddFacility(Guid siteId, NamedInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SitesAudit.FacilityCreated, async (_, token) =>
        {
            Flow.Found(await repo.Site(siteId, token));
            var facility = new Facility(siteId, input.Code, input.Name);
            repo.Add(facility);
            return facility.Dto();
        }, ct);

    public Task<Result<IReadOnlyList<BuildingDto>>> Buildings(Guid facilityId, CancellationToken ct) =>
        useCases.Read<IReadOnlyList<BuildingDto>>(Permissions.InfrastructureRead, async (_, token) =>
        {
            await FacilityWithSite(facilityId, token);
            return (await repo.Buildings(facilityId, token)).Select(x => x.Dto()).ToArray();
        }, ct);

    public Task<Result<BuildingDto>> GetBuilding(Guid id, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (_, token) =>
        {
            var building = Flow.Found(await repo.Building(id, token));
            await FacilityWithSite(building.FacilityId, token);
            return building.Dto();
        }, ct);

    public Task<Result<BuildingDto>> AddBuilding(Guid facilityId, NamedInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SitesAudit.BuildingCreated, async (_, token) =>
        {
            await FacilityWithSite(facilityId, token);
            var building = new Building(facilityId, input.Code, input.Name);
            repo.Add(building);
            return building.Dto();
        }, ct);

    // A child is only readable through an intact chain up to its site.
    private async Task<Facility> FacilityWithSite(Guid facilityId, CancellationToken ct)
    {
        var facility = Flow.Found(await repo.Facility(facilityId, ct));
        Flow.Found(await repo.Site(facility.SiteId, ct));
        return facility;
    }
}
