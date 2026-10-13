using Microsoft.EntityFrameworkCore;
using Pyxis.Domain.Racks;
using Pyxis.Database.Persistence;
using Pyxis.Application.Racks;
namespace Pyxis.Database.Racks;

public sealed class RacksRepository(PyxisDbContext db) : IRacksRepository
{
    public Task<List<Rack>> TargetRacks(int page, int size, CancellationToken ct) => db.Racks.Where(x => x.IsActive).OrderBy(x => x.Code).ThenBy(x => x.Id).Skip(checked((page - 1) * size)).Take(size).ToListAsync(ct);
    public async Task<(IReadOnlyList<Rack> Items, int Total)> RackPage(Guid zoneId, int page, int size, CancellationToken ct)
    {
        var query = db.Racks.Where(x => x.ZoneId == zoneId);
        var total = await query.CountAsync(ct);
        var items = await query.OrderBy(x => x.Code).ThenBy(x => x.Id).Skip(checked((page - 1) * size)).Take(size).ToListAsync(ct);
        return (items, total);
    }
    public Task<List<RackReservation>> CurrentReservations(Guid rackId, DateTimeOffset atUtc, CancellationToken ct) => db.Reservations.Where(x => x.RackId == rackId && x.Status == ReservationStatus.Confirmed && x.FromUtc <= atUtc && x.UntilUtc > atUtc).ToListAsync(ct);
    public async Task<(IReadOnlyList<RackReservation> Items, int Total)> ReservationPage(Guid? rackId, Guid? tenantId, int page, int size, CancellationToken ct)
    {
        if (rackId is null && tenantId is null)
            throw new ArgumentException("A rack or verified tenant scope is required.");
        var query = db.Reservations.AsQueryable();
        if (rackId.HasValue)
            query = query.Where(x => x.RackId == rackId.Value);
        if (tenantId.HasValue)
            query = query.Where(x => x.TenantId == tenantId.Value && x.OwnerScope == OwnerScope.Tenant);
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(x => x.FromUtc).ThenBy(x => x.Id).Skip(checked((page - 1) * size)).Take(size).ToListAsync(ct);
        return (items, total);
    }
    public Task<Rack?> Rack(Guid id, CancellationToken ct) => db.Racks.FirstOrDefaultAsync(x => x.Id == id, ct);
    public Task<List<Rack>> Racks(Guid id, CancellationToken ct) => db.Racks.Where(x => x.ZoneId == id).OrderBy(x => x.Code).ToListAsync(ct);
    public Task<List<Rack>> RacksForZones(IReadOnlyList<Guid> ids, CancellationToken ct) => db.Racks.Where(x => ids.Contains(x.ZoneId)).ToListAsync(ct);
    public Task<List<RackReservation>> Reservations(Guid id, CancellationToken ct) => db.Reservations.Where(x => x.RackId == id).ToListAsync(ct);
    public Task<RackReservation?> Reservation(Guid id, CancellationToken ct) => db.Reservations.FirstOrDefaultAsync(x => x.Id == id, ct);
    public Task<RackReservation?> OwnReservation(Guid id, Guid tenantId, CancellationToken ct) => db.Reservations.FirstOrDefaultAsync(x => x.Id == id && x.TenantId == tenantId && x.OwnerScope == OwnerScope.Tenant, ct);
    public Task<RackReservation?> ReservationByKey(Guid id, string key, CancellationToken ct) => db.Reservations.FirstOrDefaultAsync(x => x.ActorId == id && x.RequestKey == key, ct);
    public Task<List<RackPlacement>> Placements(Guid id, CancellationToken ct) => db.Placements.Where(x => x.RackId == id).ToListAsync(ct);
    public Task<RackPlacement?> Placement(Guid id, CancellationToken ct) => db.Placements.FirstOrDefaultAsync(x => x.Id == id, ct);
    public Task<RackPlacement?> OwnPlacement(Guid id, Guid tenantId, CancellationToken ct) => db.Placements.FirstOrDefaultAsync(x => x.Id == id && x.TenantId == tenantId, ct);
    public Task<RackPlacement?> PlacementByAsset(Guid id, CancellationToken ct) => db.Placements.FirstOrDefaultAsync(x => x.AssetId == id, ct);
    public void Add(Rack value) => db.Racks.Add(value);
    public void Add(RackReservation value) => db.Reservations.Add(value);
    public void Add(RackPlacement value) => db.Placements.Add(value);
    public void Remove(RackPlacement value) => db.Placements.Remove(value);
}
