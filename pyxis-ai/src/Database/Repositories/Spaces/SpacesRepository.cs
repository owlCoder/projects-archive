using Microsoft.EntityFrameworkCore;
using Pyxis.Application.Spaces;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Spaces;

namespace Pyxis.Database.Spaces;

public sealed class SpacesRepository(PyxisDbContext db) : ISpacesRepository
{
    public Task<Room?> Room(Guid id, CancellationToken ct) => db.Rooms.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<List<Room>> Rooms(Guid buildingId, CancellationToken ct) =>
        db.Rooms.Where(x => x.BuildingId == buildingId).OrderBy(x => x.Code).ToListAsync(ct);

    public Task<Zone?> Zone(Guid id, CancellationToken ct) => db.Zones.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<List<Zone>> Zones(Guid roomId, CancellationToken ct) =>
        db.Zones.Where(x => x.RoomId == roomId).OrderBy(x => x.Code).ToListAsync(ct);

    public Task<List<Guid>> ZoneIdsForBuildings(IReadOnlyList<Guid> buildingIds, CancellationToken ct) =>
        (from zone in db.Zones
         join room in db.Rooms on zone.RoomId equals room.Id
         where buildingIds.Contains(room.BuildingId)
         select zone.Id).ToListAsync(ct);

    public Task<ExpansionPlan?> Expansion(Guid id, CancellationToken ct) => db.ExpansionPlans.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<List<ExpansionPlan>> Expansions(Guid buildingId, CancellationToken ct) =>
        db.ExpansionPlans.Where(x => x.BuildingId == buildingId).ToListAsync(ct);

    public void Add(Room room) => db.Rooms.Add(room);

    public void Add(Zone zone) => db.Zones.Add(zone);

    public void Add(ExpansionPlan plan) => db.ExpansionPlans.Add(plan);
}
