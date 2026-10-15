using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Security;
using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

public sealed class SiteResponsibilitiesService(ISitesRepository repo, UseCases useCases, IIdentityLookup identities)
{
    private const int MaxResponsibles = 30;

    public Task<Result<IReadOnlyList<ResponsibilityDto>>> List(Guid siteId, CancellationToken ct) =>
        useCases.Read<IReadOnlyList<ResponsibilityDto>>(Permissions.InfrastructureRead, async (_, token) =>
        {
            Flow.Found(await repo.Site(siteId, token));
            return (await repo.Responsibles(siteId, token)).Select(x => x.Dto()).ToArray();
        }, ct);

    public Task<Result<IReadOnlyList<ResponsibilityDto>>> Replace(Guid siteId, IReadOnlyList<ResponsibleInput> input, CancellationToken ct) =>
        useCases.Write<IReadOnlyList<ResponsibilityDto>>(Permissions.InfrastructureManage, SitesAudit.ResponsiblesReplaced, async (_, token) =>
        {
            Flow.Found(await repo.Site(siteId, token));
            var isDistinct = input.Select(x => x.IdentityRef).Distinct().Count() == input.Count;
            Flow.Require(
                input.Count <= MaxResponsibles && isDistinct,
                ErrorCodes.ResponsiblesInvalid, "Choose up to 30 distinct identities.", ErrorKind.Validation);
            var replacement = new List<Responsibility>();
            foreach (var item in input)
            {
                var identity = Flow.Found(await identities.Find(item.IdentityRef, token), ErrorCodes.IdentityNotFound);
                Flow.Require(identity.IsActive, ErrorCodes.IdentityInactive, "Identity is inactive.", ErrorKind.Validation);
                replacement.Add(new(siteId, identity.Id, identity.DisplayName, item.Function));
            }
            repo.ReplaceResponsibles(await repo.Responsibles(siteId, token), replacement);
            return replacement.Select(x => x.Dto()).ToArray();
        }, ct, siteId);
}
