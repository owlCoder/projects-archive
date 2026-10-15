using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Security;
using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

public sealed class RegionsService(ISitesRepository repo, UseCases useCases)
{
    public Task<Result<IReadOnlyList<RegionDto>>> List(CancellationToken ct) =>
        useCases.Read<IReadOnlyList<RegionDto>>(Permissions.InfrastructureRead, async (_, token) =>
            (await repo.Regions(token)).OrderBy(x => x.Code).Select(x => x.Dto()).ToArray(), ct);

    public Task<Result<RegionDto>> Create(NamedInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SitesAudit.RegionCreated, (_, _) =>
        {
            var region = new Region(input.Code, input.Name);
            repo.Add(region);
            return Task.FromResult(region.Dto());
        }, ct);

    public Task<Result<bool>> Delete(Guid id, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SitesAudit.RegionDeleted, async (_, token) =>
        {
            var region = Flow.Found(await repo.Region(id, token));
            var inUse = (await repo.ListSites(token)).Any(x => x.RegionId == id);
            Flow.Require(!inUse, ErrorCodes.RegionInUse, "Region contains sites.");
            repo.Delete(region);
            return true;
        }, ct, id);
}
