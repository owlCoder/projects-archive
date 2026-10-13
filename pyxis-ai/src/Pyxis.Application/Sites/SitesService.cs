using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Sites;
namespace Pyxis.Application.Sites;

public sealed class SitesService(ISitesRepository repo, IActorContext actors, IUnitOfWork work, IIdentityLookup identities, ISiteCapacityReader capacity, TimeProvider clock)
{
    private Actor Require(string permission)
    {
        var actor = actors.Current;
        actor.Require(permission);
        return actor;
    }
    private Task<Result<T>> Write<T>(string action, Func<Actor, CancellationToken, Task<T>> change, CancellationToken ct, Guid? resourceId = null) => Flow.Run(async () =>
    {
        var actor = Require("infrastructure:manage");
        return await work.Write(actor, action, token => change(actor, token), ct, resourceId);
    });
    public Task<Result<Page<SiteDto>>> List(string? regionCode, string? status, int page, int size, CancellationToken ct) => Flow.Run(async () =>
    {
        Require("infrastructure:read");
        var sites = await repo.ListSites(ct);
        if (regionCode is not null)
        {
            var code = Text.Code(regionCode);
            var ids = (await repo.Regions(ct)).Where(x => x.Code == code).Select(x => x.Id).ToHashSet();
            sites = sites.Where(x => ids.Contains(x.RegionId)).ToList();
        }
        if (status is not null)
        {
            var value = Text.EnumValue<SiteStatus>(status, "SITE_STATUS_INVALID");
            sites = sites.Where(x => x.Status == value).ToList();
        }
        return Mapping.Page(sites.OrderBy(x => x.Code).Select(x => x.Dto()), page, size);
    });
    public Task<Result<SiteDto>> Get(Guid id, CancellationToken ct) => Flow.Run(async () => { Require("infrastructure:read"); return Flow.Found(await repo.Site(id, ct)).Dto(); });
    public Task<Result<SiteDto>> Create(SiteInput input, CancellationToken ct) => Write("sites.create", async (_, token) =>
    {
        Flow.Found(await repo.Region(input.RegionId, token), "REGION_NOT_FOUND");
        var site = new Site(input.Code, input.Name, input.Address, input.RegionId);
        repo.Add(site);
        return site.Dto();
    }, ct);
    public Task<Result<SiteDto>> Update(Guid id, SiteInput input, CancellationToken ct) => Write("sites.update", async (_, token) =>
    {
        var site = Flow.Found(await repo.Site(id, token));
        Flow.Found(await repo.Region(input.RegionId, token), "REGION_NOT_FOUND");
        site.Update(input.Code, input.Name, input.Address, input.RegionId, input.Version);
        return site.Dto();
    }, ct);
    public Task<Result<SiteDto>> Status(Guid id, string status, long version, CancellationToken ct) => Write("sites.status", async (_, token) =>
    {
        var site = Flow.Found(await repo.Site(id, token));
        site.ChangeStatus(Text.EnumValue<SiteStatus>(status, "SITE_STATUS_INVALID"), version);
        return site.Dto();
    }, ct);
    public Task<Result<SiteDto>> Criticality(Guid id, CriticalityInput input, CancellationToken ct) => Write("sites.criticality", async (_, token) =>
    {
        var site = Flow.Found(await repo.Site(id, token));
        site.SetCriticality(Text.EnumValue<Domain.Sites.Criticality>(input.Criticality, "CRITICALITY_INVALID"), input.Version);
        return site.Dto();
    }, ct);
    public Task<Result<bool>> Delete(Guid id, CancellationToken ct) => Write("sites.delete", async (_, token) =>
    {
        var site = Flow.Found(await repo.Site(id, token));
        Flow.Require((await repo.Facilities(id, token)).Count == 0 && (await repo.Plans(id, token)).Count == 0 && (await repo.Responsibles(id, token)).Count == 0, "SITE_HAS_RESOURCES", "Deactivate a site that contains resources.");
        Flow.Require(site.Status == SiteStatus.Draft, "SITE_DELETE_REQUIRES_DRAFT", "Only a completely empty draft site may be deleted.");
        repo.Delete(site);
        return true;
    }, ct, id);
    public Task<Result<CapacityDto>> Capacity(Guid id, CancellationToken ct) => Flow.Run(async () =>
    {
        Require("infrastructure:read");
        Flow.Found(await repo.Site(id, ct));
        return await work.Read(token => capacity.Read(id, clock.GetUtcNow(), token), ct);
    });
    public Task<Result<IReadOnlyList<RegionDto>>> Regions(CancellationToken ct) => Flow.Run<IReadOnlyList<RegionDto>>(async () =>
    {
        Require("infrastructure:read");
        return (await repo.Regions(ct)).OrderBy(x => x.Code).Select(x => x.Dto()).ToArray();
    });
    public Task<Result<RegionDto>> CreateRegion(NamedInput input, CancellationToken ct) => Write("regions.create", (_, _) =>
    {
        var region = new Region(input.Code, input.Name);
        repo.Add(region);
        return Task.FromResult(region.Dto());
    }, ct);
    public Task<Result<bool>> DeleteRegion(Guid id, CancellationToken ct) => Write("regions.delete", async (_, token) =>
    {
        var region = Flow.Found(await repo.Region(id, token));
        Flow.Require(!(await repo.ListSites(token)).Any(x => x.RegionId == id), "REGION_IN_USE", "Region contains sites.");
        repo.Delete(region);
        return true;
    }, ct, id);
    public Task<Result<IReadOnlyList<FacilityDto>>> Facilities(Guid siteId, CancellationToken ct) => Flow.Run<IReadOnlyList<FacilityDto>>(async () =>
    {
        Require("infrastructure:read");
        Flow.Found(await repo.Site(siteId, ct));
        return (await repo.Facilities(siteId, ct)).Select(x => x.Dto()).ToArray();
    });
    public Task<Result<FacilityDto>> AddFacility(Guid siteId, NamedInput input, CancellationToken ct) => Write("facilities.create", async (_, token) =>
    {
        Flow.Found(await repo.Site(siteId, token));
        var facility = new Facility(siteId, input.Code, input.Name);
        repo.Add(facility);
        return facility.Dto();
    }, ct);
    public Task<Result<IReadOnlyList<BuildingDto>>> Buildings(Guid facilityId, CancellationToken ct) => Flow.Run<IReadOnlyList<BuildingDto>>(async () =>
    {
        Require("infrastructure:read");
        var facility = Flow.Found(await repo.Facility(facilityId, ct));
        Flow.Found(await repo.Site(facility.SiteId, ct));
        return (await repo.Buildings(facilityId, ct)).Select(x => x.Dto()).ToArray();
    });
    public Task<Result<FacilityDto>> GetFacility(Guid id, CancellationToken ct) => Flow.Run(async () =>
    {
        Require("infrastructure:read");
        var facility = Flow.Found(await repo.Facility(id, ct));
        Flow.Found(await repo.Site(facility.SiteId, ct));
        return facility.Dto();
    });
    public Task<Result<BuildingDto>> GetBuilding(Guid id, CancellationToken ct) => Flow.Run(async () =>
    {
        Require("infrastructure:read");
        var building = Flow.Found(await repo.Building(id, ct));
        var facility = Flow.Found(await repo.Facility(building.FacilityId, ct));
        Flow.Found(await repo.Site(facility.SiteId, ct));
        return building.Dto();
    });
    public Task<Result<BuildingDto>> AddBuilding(Guid facilityId, NamedInput input, CancellationToken ct) => Write("buildings.create", async (_, token) =>
    {
        var facility = Flow.Found(await repo.Facility(facilityId, token));
        Flow.Found(await repo.Site(facility.SiteId, token));
        var building = new Building(facilityId, input.Code, input.Name);
        repo.Add(building);
        return building.Dto();
    }, ct);
    public Task<Result<IReadOnlyList<ResponsibilityDto>>> Responsibles(Guid id, CancellationToken ct) => Flow.Run<IReadOnlyList<ResponsibilityDto>>(async () =>
    {
        Require("infrastructure:read");
        Flow.Found(await repo.Site(id, ct));
        return (await repo.Responsibles(id, ct)).Select(x => x.Dto()).ToArray();
    });
    public Task<Result<IReadOnlyList<ResponsibilityDto>>> SetResponsibles(Guid id, IReadOnlyList<ResponsibleInput> input, CancellationToken ct) => Write<IReadOnlyList<ResponsibilityDto>>("sites.responsibles", async (_, token) =>
    {
        Flow.Found(await repo.Site(id, token));
        Flow.Require(input.Count <= 30 && input.Select(x => x.IdentityRef).Distinct().Count() == input.Count, "RESPONSIBLES_INVALID", "Choose up to 30 distinct identities.", ErrorKind.Validation);
        var next = new List<Responsibility>();
        foreach (var item in input)
        {
            var identity = Flow.Found(await identities.Find(item.IdentityRef, token), "IDENTITY_NOT_FOUND");
            Flow.Require(identity.IsActive, "IDENTITY_INACTIVE", "Identity is inactive.", ErrorKind.Validation);
            next.Add(new(id, identity.Id, identity.DisplayName, item.Function));
        }
        repo.ReplaceResponsibles(id, await repo.Responsibles(id, token), next);
        return next.Select(x => x.Dto()).ToArray();
    }, ct, id);
    public Task<Result<IReadOnlyList<ContinuityPlanDto>>> Plans(Guid id, CancellationToken ct) => Flow.Run<IReadOnlyList<ContinuityPlanDto>>(async () =>
    {
        Require("infrastructure:manage");
        Flow.Found(await repo.Site(id, ct));
        return (await repo.Plans(id, ct)).OrderByDescending(x => x.Revision).Select(x => x.Dto()).ToArray();
    });
    public Task<Result<ContinuityPlanDto>> PublishPlan(Guid id, Guid? previousId, ContinuityInput input, CancellationToken ct) => Write("sites.continuity", async (actor, token) =>
    {
        Flow.Found(await repo.Site(id, token));
        var history = await repo.Plans(id, token);
        if (previousId.HasValue)
            Flow.Require(history.Any(x => x.Id == previousId), "PLAN_NOT_FOUND", "Plan not found.", ErrorKind.NotFound);
        Flow.Require(input.ReviewedAtUtc <= clock.GetUtcNow(), "PLAN_REVIEW_INVALID", "Review timestamp cannot be in the future.", ErrorKind.Validation);
        var plan = new ContinuityPlan(id, history.Count == 0 ? 1 : history.Max(x => x.Revision) + 1, input.Summary, input.RecoveryContacts, input.Procedure, input.ReviewedAtUtc, actor.Id);
        repo.Add(plan);
        return plan.Dto();
    }, ct);
}
public sealed class SiteOperationalPolicy(ISitesRepository repo) : ISiteOperationalPolicy
{
    public async Task<SiteReadContract> ByBuilding(Guid id, CancellationToken ct)
    {
        var building = Flow.Found(await repo.Building(id, ct), "BUILDING_NOT_FOUND");
        var facility = Flow.Found(await repo.Facility(building.FacilityId, ct));
        var site = Flow.Found(await repo.Site(facility.SiteId, ct));
        return new(site.Id, building.Id, site.Status.ToString(), site.Status == SiteStatus.Active && facility.IsActive && building.IsActive, site.Code, site.Name);
    }
    public async Task<IReadOnlyList<Guid>> BuildingIds(Guid siteId, CancellationToken ct)
    {
        Flow.Found(await repo.Site(siteId, ct));
        return await repo.BuildingIdsForSite(siteId, ct);
    }
}
