using Pyxis.Domain.Racks;

namespace Pyxis.Application.Racks;

public static class RacksRepositoryExtensions
{
    public static async Task<RackOccupancy> Occupancy(this IRacksRepository repo, Rack rack, CancellationToken ct) =>
        new(rack, await repo.Placements(rack.Id, ct), await repo.Reservations(rack.Id, ct));
}
