using Microsoft.EntityFrameworkCore;
using Pyxis.Domain.Spaces;
using Pyxis.Database.Persistence;
using Pyxis.Application.Spaces;
namespace Pyxis.Database.Spaces;

public sealed class SpacesRepository(PyxisDbContext db) : ISpacesRepository
{
    public Task<Room?> Room(Guid id, CancellationToken ct) => db.Rooms.FirstOrDefaultAsync(x => x.Id == id, ct);
    public Task<List<Room>> Rooms(Guid id, CancellationToken ct) => db.Rooms.Where(x => x.BuildingId == id).OrderBy(x => x.Code).ToListAsync(ct);
    public Task<Zone?> Zone(Guid id, CancellationToken ct) => db.Zones.FirstOrDefaultAsync(x => x.Id == id, ct);
    public Task<List<Zone>> Zones(Guid id, CancellationToken ct) => db.Zones.Where(x => x.RoomId == id).OrderBy(x => x.Code).ToListAsync(ct);
    public Task<List<Guid>> ZoneIdsForBuildings(IReadOnlyList<Guid> buildingIds, CancellationToken ct) => (from z in db.Zones join r in db.Rooms on z.RoomId equals r.Id where buildingIds.Contains(r.BuildingId) select z.Id).ToListAsync(ct);
    public Task<ExpansionPlan?> Expansion(Guid id, CancellationToken ct) => db.ExpansionPlans.FirstOrDefaultAsync(x => x.Id == id, ct);
    public Task<List<ExpansionPlan>> Expansions(Guid id, CancellationToken ct) => db.ExpansionPlans.Where(x => x.BuildingId == id).ToListAsync(ct);
    public void Add(Room value) => db.Rooms.Add(value);
    public void Add(Zone value) => db.Zones.Add(value);
    public void Add(ExpansionPlan value) => db.ExpansionPlans.Add(value);
}
