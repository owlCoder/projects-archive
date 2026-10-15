using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Security;
using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

// Plans are append-only revisions; recovery details are visible to infrastructure managers only.
public sealed class ContinuityPlansService(ISitesRepository repo, UseCases useCases, TimeProvider clock)
{
    public Task<Result<IReadOnlyList<ContinuityPlanDto>>> List(Guid siteId, CancellationToken ct) =>
        useCases.Read<IReadOnlyList<ContinuityPlanDto>>(Permissions.InfrastructureManage, async (_, token) =>
        {
            Flow.Found(await repo.Site(siteId, token));
            return (await repo.Plans(siteId, token)).OrderByDescending(x => x.Revision).Select(x => x.Dto()).ToArray();
        }, ct);

    public Task<Result<ContinuityPlanDto>> Publish(Guid siteId, Guid? supersededPlanId, ContinuityInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SitesAudit.ContinuityPlanPublished, async (actor, token) =>
        {
            Flow.Found(await repo.Site(siteId, token));
            var history = await repo.Plans(siteId, token);
            if (supersededPlanId.HasValue)
                Flow.Require(history.Any(x => x.Id == supersededPlanId), ErrorCodes.PlanNotFound, "Plan not found.", ErrorKind.NotFound);
            Flow.Require(
                input.ReviewedAtUtc <= clock.GetUtcNow(),
                ErrorCodes.PlanReviewInvalid, "Review timestamp cannot be in the future.", ErrorKind.Validation);
            var revision = history.Count == 0 ? 1 : history.Max(x => x.Revision) + 1;
            var plan = new ContinuityPlan(siteId, revision, input.Summary, input.RecoveryContacts, input.Procedure, input.ReviewedAtUtc, actor.Id);
            repo.Add(plan);
            return plan.Dto();
        }, ct);
}
