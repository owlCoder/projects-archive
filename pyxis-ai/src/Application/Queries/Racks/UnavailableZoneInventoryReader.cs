using Pyxis.Application.Spaces;
using Pyxis.Contracts;

namespace Pyxis.Application.Racks;

// Used when the inventory integration is switched off: "not available" is not a claim that the zone is empty.
public sealed class UnavailableZoneInventoryReader : IZoneInventoryReader
{
    public Task<ZoneInventoryDto> Read(Guid zoneId, int page, int size, CancellationToken ct) =>
        Task.FromResult(new ZoneInventoryDto([], [], [], DataCompleteness.NotAvailable, page, size));
}
