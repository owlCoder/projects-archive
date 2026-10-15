using Microsoft.EntityFrameworkCore;
using Pyxis.Application.Racks;
using Pyxis.Contracts;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Racks;

namespace Pyxis.Database.Racks;

public sealed class RacksRepository(PyxisDbContext db) : IRacksRepository
{
    public Task<Rack?> Rack(Guid id, CancellationToken ct) => db.Racks.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<List<Rack>> Racks(Guid zoneId, CancellationToken ct) =>
        db.Racks.Where(x => x.ZoneId == zoneId).OrderBy(x => x.Code).ToListAsync(ct);

    public Task<List<Rack>> RacksForZones(IReadOnlyList<Guid> zoneIds, CancellationToken ct) =>
        db.Racks.Where(x => zoneIds.Contains(x.ZoneId)).ToListAsync(ct);

    public Task<Page<Rack>> RackPage(Guid zoneId, int page, int size, CancellationToken ct) =>
        db.Racks.Where(x => x.ZoneId == zoneId).OrderBy(x => x.Code).ThenBy(x => x.Id).ToPage(page, size, ct);

    public Task<List<Rack>> ActiveRacks(int page, int size, CancellationToken ct) =>
        db.Racks.Where(x => x.IsActive).OrderBy(x => x.Code).ThenBy(x => x.Id).Page(page, size).ToListAsync(ct);

    public Task<RackReservation?> Reservation(Guid id, CancellationToken ct) =>
        db.Reservations.FirstOrDefaultAsync(x => x.Id == id, ct);

    // Ownership is part of the query itself, so a foreign reservation can never be loaded and then merely "checked".
    public Task<RackReservation?> OwnReservation(Guid id, Guid tenantId, CancellationToken ct) =>
        OwnedBy(tenantId).FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<RackReservation?> ReservationByKey(Guid actorId, string key, CancellationToken ct) =>
        db.Reservations.FirstOrDefaultAsync(x => x.ActorId == actorId && x.RequestKey == key, ct);

    public Task<List<RackReservation>> Reservations(Guid rackId, CancellationToken ct) =>
        db.Reservations.Where(x => x.RackId == rackId).ToListAsync(ct);

    public Task<List<RackReservation>> CurrentReservations(Guid rackId, DateTimeOffset atUtc, CancellationToken ct) =>
        db.Reservations
            .Where(x => x.RackId == rackId && x.Status == ReservationStatus.Confirmed && x.FromUtc <= atUtc && x.UntilUtc > atUtc)
            .ToListAsync(ct);

    public Task<Page<RackReservation>> ReservationsForRack(Guid rackId, int page, int size, CancellationToken ct) =>
        Newest(db.Reservations.Where(x => x.RackId == rackId)).ToPage(page, size, ct);

    public Task<Page<RackReservation>> ReservationsForTenant(Guid tenantId, int page, int size, CancellationToken ct) =>
        Newest(OwnedBy(tenantId)).ToPage(page, size, ct);

    public Task<RackPlacement?> Placement(Guid id, CancellationToken ct) => db.Placements.FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<RackPlacement?> OwnPlacement(Guid id, Guid tenantId, CancellationToken ct) =>
        db.Placements.FirstOrDefaultAsync(x => x.Id == id && x.TenantId == tenantId, ct);

    public Task<RackPlacement?> PlacementByAsset(Guid assetId, CancellationToken ct) =>
        db.Placements.FirstOrDefaultAsync(x => x.AssetId == assetId, ct);

    public Task<List<RackPlacement>> Placements(Guid rackId, CancellationToken ct) =>
        db.Placements.Where(x => x.RackId == rackId).ToListAsync(ct);

    public void Add(Rack rack) => db.Racks.Add(rack);

    public void Add(RackReservation reservation) => db.Reservations.Add(reservation);

    public void Add(RackPlacement placement) => db.Placements.Add(placement);

    public void Remove(RackPlacement placement) => db.Placements.Remove(placement);

    private IQueryable<RackReservation> OwnedBy(Guid tenantId) =>
        db.Reservations.Where(x => x.TenantId == tenantId && x.OwnerScope == OwnerScope.Tenant);

    private static IOrderedQueryable<RackReservation> Newest(IQueryable<RackReservation> reservations) =>
        reservations.OrderByDescending(x => x.FromUtc).ThenBy(x => x.Id);
}
