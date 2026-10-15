using Pyxis.Domain;

namespace Pyxis.Application.Racks;

public static class ReservationEntitlementsExtensions
{
    public static async Task Require(this IReservationEntitlements entitlements, Guid tenantId, Guid rackId, CancellationToken ct) =>
        Flow.Require(
            await entitlements.CanReserve(tenantId, rackId, ct),
            ErrorCodes.RackEntitlementDenied, "Rack is not entitled for this tenant.", ErrorKind.Forbidden);
}
