using Pyxis.Application.Racks;

namespace Pyxis.Infrastructure.Auth;

// Registered when no entitlement source is configured: no tenant is entitled to any rack.
public sealed class UnavailableEntitlements : IReservationEntitlements
{
    public Task<bool> CanReserve(Guid tenantId, Guid rackId, CancellationToken ct) => Task.FromResult(false);
}
