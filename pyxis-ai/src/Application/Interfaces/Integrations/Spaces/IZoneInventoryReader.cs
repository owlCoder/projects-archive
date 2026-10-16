using Pyxis.Contracts;

namespace Pyxis.Application.Spaces;

public interface IZoneInventoryReader
{
    Task<ZoneInventoryDto> Read(Guid zoneId, int page, int size, CancellationToken ct);
}
