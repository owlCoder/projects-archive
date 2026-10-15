using Pyxis.Contracts;

namespace Pyxis.Application.Sites;

public interface ISiteCapacityReader
{
    Task<CapacityDto> Read(Guid siteId, DateTimeOffset atUtc, CancellationToken ct);
}
