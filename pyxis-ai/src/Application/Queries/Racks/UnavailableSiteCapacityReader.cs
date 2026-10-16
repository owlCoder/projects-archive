using Pyxis.Application.Sites;
using Pyxis.Contracts;

namespace Pyxis.Application.Racks;

// Used when the capacity integration is switched off: unknown values stay null instead of becoming zero.
public sealed class UnavailableSiteCapacityReader : ISiteCapacityReader
{
    public Task<CapacityDto> Read(Guid siteId, DateTimeOffset atUtc, CancellationToken ct) =>
        Task.FromResult(new CapacityDto(null, null, null, null, null, atUtc, DataCompleteness.NotAvailable));
}
