using Pyxis.Contracts;
using Pyxis.Domain.Racks;

namespace Pyxis.Application.Racks;

public interface IReservationStore
{
    Task<RackReservation?> Reservation(Guid id, CancellationToken ct);

    // Returns the reservation only when it belongs to the tenant; a foreign one is indistinguishable from a missing one.
    Task<RackReservation?> OwnReservation(Guid id, Guid tenantId, CancellationToken ct);
    Task<RackReservation?> ReservationByKey(Guid actorId, string key, CancellationToken ct);
    Task<List<RackReservation>> Reservations(Guid rackId, CancellationToken ct);
    Task<List<RackReservation>> CurrentReservations(Guid rackId, DateTimeOffset atUtc, CancellationToken ct);
    Task<Page<RackReservation>> ReservationsForRack(Guid rackId, int page, int size, CancellationToken ct);
    Task<Page<RackReservation>> ReservationsForTenant(Guid tenantId, int page, int size, CancellationToken ct);

    void Add(RackReservation reservation);
}
