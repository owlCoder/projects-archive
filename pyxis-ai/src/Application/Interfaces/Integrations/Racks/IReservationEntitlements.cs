namespace Pyxis.Application.Racks;

public interface IReservationEntitlements
{
    Task<bool> CanReserve(Guid tenantId, Guid rackId, CancellationToken cancellationToken);
}
