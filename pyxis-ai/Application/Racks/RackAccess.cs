using Pyxis.Application.Spaces;
using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Racks;

namespace Pyxis.Application.Racks;

// Resolves a rack together with its zone and applies the zone access rule and parent status checks.
// Writes call this inside the unit of work, so status and occupancy are judged in the same critical section.
public sealed class RackAccess(IRacksRepository repo, IZonePlacementPolicy zones)
{
    public Task<ZoneReadContract> Zone(Guid zoneId, CancellationToken ct) => zones.Read(zoneId, ct);

    public async Task<ZoneReadContract> VisibleZone(Guid zoneId, Actor actor, CancellationToken ct)
    {
        var zone = await Zone(zoneId, ct);
        actor.RequireAccess(zone);
        return zone;
    }

    public async Task<ZoneReadContract> OperationalZone(Guid zoneId, Actor actor, CancellationToken ct)
    {
        var zone = await VisibleZone(zoneId, actor, ct);
        Flow.Require(zone.IsPlacementAllowed, zone.ErrorCode, "Parent infrastructure is not operational.");
        return zone;
    }

    public async Task<(Rack Rack, ZoneReadContract Zone)> VisibleRack(
        Guid rackId, Actor actor, CancellationToken ct, string notFoundCode = ErrorCodes.ResourceNotFound)
    {
        var rack = Flow.Found(await repo.Rack(rackId, ct), notFoundCode);
        return (rack, await VisibleZone(rack.ZoneId, actor, ct));
    }

    public async Task<(Rack Rack, ZoneReadContract Zone)> OperationalRack(Guid rackId, Actor actor, CancellationToken ct)
    {
        var rack = Flow.Found(await repo.Rack(rackId, ct), ErrorCodes.RackNotFound);
        var zone = await OperationalZone(rack.ZoneId, actor, ct);
        Flow.Require(rack.IsActive, ErrorCodes.RackInactive, "Rack is inactive.");
        return (rack, zone);
    }
}
