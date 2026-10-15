using Pyxis.Application.Racks;

namespace Pyxis.Infrastructure.Auth;

public sealed class DevelopmentEntitlements : IReservationEntitlements
{
    private static readonly Guid[] Tenants = [DemoIds.TenantA, DemoIds.TenantB];
    private static readonly Guid[] Racks = [DemoIds.RackOne, DemoIds.RackTwo];

    public Task<bool> CanReserve(Guid tenantId, Guid rackId, CancellationToken ct) =>
        Task.FromResult(Tenants.Contains(tenantId) && Racks.Contains(rackId));
}
