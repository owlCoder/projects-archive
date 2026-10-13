using Pyxis.Contracts;
using Pyxis.Domain.Racks;

namespace Pyxis.Application.Racks;

public interface IRacksRepository
{
    Task<Rack?> Rack(Guid id, CancellationToken ct);
    Task<List<Rack>> Racks(Guid zoneId, CancellationToken ct);
    Task<List<Rack>> RacksForZones(IReadOnlyList<Guid> zoneIds, CancellationToken ct);
    Task<Page<Rack>> RackPage(Guid zoneId, int page, int size, CancellationToken ct);
    Task<List<Rack>> ActiveRacks(int page, int size, CancellationToken ct);

    Task<RackReservation?> Reservation(Guid id, CancellationToken ct);
    Task<RackReservation?> OwnReservation(Guid id, Guid tenantId, CancellationToken ct);
    Task<RackReservation?> ReservationByKey(Guid actorId, string key, CancellationToken ct);
    Task<List<RackReservation>> Reservations(Guid rackId, CancellationToken ct);
    Task<List<RackReservation>> CurrentReservations(Guid rackId, DateTimeOffset atUtc, CancellationToken ct);
    Task<Page<RackReservation>> ReservationsForRack(Guid rackId, int page, int size, CancellationToken ct);
    Task<Page<RackReservation>> ReservationsForTenant(Guid tenantId, int page, int size, CancellationToken ct);

    Task<RackPlacement?> Placement(Guid id, CancellationToken ct);
    Task<RackPlacement?> OwnPlacement(Guid id, Guid tenantId, CancellationToken ct);
    Task<RackPlacement?> PlacementByAsset(Guid assetId, CancellationToken ct);
    Task<List<RackPlacement>> Placements(Guid rackId, CancellationToken ct);

    void Add(Rack rack);
    void Add(RackReservation reservation);
    void Add(RackPlacement placement);
    void Remove(RackPlacement placement);
}
