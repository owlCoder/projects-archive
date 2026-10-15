using Pyxis.Contracts;

namespace Pyxis.Application.Spaces;

// What other modules may know about a zone: its purpose, access rule and whether its whole parent chain is operational.
public interface IZonePlacementPolicy
{
    Task<ZoneReadContract> Read(Guid zoneId, CancellationToken ct);
    Task<IReadOnlyList<Guid>> ZoneIdsForSite(Guid siteId, CancellationToken ct);
}
