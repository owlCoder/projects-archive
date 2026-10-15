using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

// Responsible people and continuity plans of a site.
public interface ISiteGovernanceStore
{
    Task<List<Responsibility>> Responsibles(Guid siteId, CancellationToken ct);
    Task<List<ContinuityPlan>> Plans(Guid siteId, CancellationToken ct);

    void Add(ContinuityPlan plan);
    void ReplaceResponsibles(IReadOnlyList<Responsibility> current, IReadOnlyList<Responsibility> replacement);
}
