using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Security;
using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

public sealed class SitesService(ISitesRepository repo, UseCases useCases, ISiteCapacityReader capacity, TimeProvider clock)
{
    public Task<Result<Page<SiteDto>>> List(string? regionCode, string? status, int page, int size, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (_, token) =>
        {
            IEnumerable<Site> sites = await repo.ListSites(token);
            if (regionCode is not null)
            {
                var code = Text.Code(regionCode);
                var regionIds = (await repo.Regions(token)).Where(x => x.Code == code).Select(x => x.Id).ToHashSet();
                sites = sites.Where(x => regionIds.Contains(x.RegionId));
            }
            if (status is not null)
            {
                var wanted = Text.EnumValue<SiteStatus>(status, ErrorCodes.SiteStatusInvalid);
                sites = sites.Where(x => x.Status == wanted);
            }
            return Paging.Slice(sites.OrderBy(x => x.Code).Select(x => x.Dto()), page, size);
        }, ct);

    public Task<Result<SiteDto>> Get(Guid id, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (_, token) => Flow.Found(await repo.Site(id, token)).Dto(), ct);

    public Task<Result<CapacityDto>> Capacity(Guid id, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (_, token) =>
        {
            Flow.Found(await repo.Site(id, token));
            return await capacity.Read(id, clock.GetUtcNow(), token);
        }, ct);

    public Task<Result<SiteDto>> Create(SiteInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SitesAudit.SiteCreated, async (_, token) =>
        {
            await RequireRegion(input.RegionId, token);
            var site = new Site(input.Code, input.Name, input.Address, input.RegionId);
            repo.Add(site);
            return site.Dto();
        }, ct);

    public Task<Result<SiteDto>> Update(Guid id, SiteInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SitesAudit.SiteUpdated, async (_, token) =>
        {
            var site = Flow.Found(await repo.Site(id, token));
            await RequireRegion(input.RegionId, token);
            site.Update(input.Code, input.Name, input.Address, input.RegionId, input.Version);
            return site.Dto();
        }, ct);

    public Task<Result<SiteDto>> ChangeStatus(Guid id, SiteStatus status, long version, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SitesAudit.SiteStatusChanged, async (_, token) =>
        {
            var site = Flow.Found(await repo.Site(id, token));
            site.ChangeStatus(status, version);
            return site.Dto();
        }, ct);

    public Task<Result<SiteDto>> SetCriticality(Guid id, CriticalityInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SitesAudit.SiteCriticalityChanged, async (_, token) =>
        {
            var site = Flow.Found(await repo.Site(id, token));
            site.SetCriticality(Text.EnumValue<Criticality>(input.Criticality, ErrorCodes.CriticalityInvalid), input.Version);
            return site.Dto();
        }, ct);

    public Task<Result<bool>> Delete(Guid id, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SitesAudit.SiteDeleted, async (_, token) =>
        {
            var site = Flow.Found(await repo.Site(id, token));
            var isEmpty = (await repo.Facilities(id, token)).Count == 0
                && (await repo.Plans(id, token)).Count == 0
                && (await repo.Responsibles(id, token)).Count == 0;
            Flow.Require(isEmpty, ErrorCodes.SiteHasResources, "Deactivate a site that contains resources.");
            Flow.Require(site.Status == SiteStatus.Draft, ErrorCodes.SiteDeleteRequiresDraft, "Only a completely empty draft site may be deleted.");
            repo.Delete(site);
            return true;
        }, ct, id);

    private async Task RequireRegion(Guid regionId, CancellationToken ct) =>
        Flow.Found(await repo.Region(regionId, ct), ErrorCodes.RegionNotFound);
}
