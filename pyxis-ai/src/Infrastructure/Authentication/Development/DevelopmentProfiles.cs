using Pyxis.Domain.Security;

namespace Pyxis.Infrastructure.Auth;

// Selectable identities for local development and tests; never registered outside Development.
public static class DevelopmentProfiles
{
    public const string InfraAdmin = "infra-admin";
    public const string Operator = "operator";
    public const string Technician = "technician";
    public const string TenantA = "tenant-a";
    public const string TenantB = "tenant-b";
    public const string Unauthorized = "unauthorized";

    public static readonly IReadOnlyDictionary<string, DevelopmentProfile> All = new Dictionary<string, DevelopmentProfile>
    {
        [InfraAdmin] = new(
            DemoIds.Admin, null, "Infra administrator", Roles.InfrastructureAdmin,
            [Permissions.InfrastructureRead, Permissions.InfrastructureManage, Permissions.ZoneRestrictedManage, Permissions.AssetsRead, Permissions.AssetsManage]),
        [Operator] = new(
            Guid.Parse("d0000000-0000-0000-0000-000000000002"), null, "Read-only operator", Roles.Operator,
            [Permissions.InfrastructureRead, Permissions.AssetsRead]),
        [Technician] = new(
            Guid.Parse("d0000000-0000-0000-0000-000000000003"), null, "Technician", Roles.Operator,
            [Permissions.InfrastructureRead, Permissions.InfrastructureManage, Permissions.AssetsRead, Permissions.AssetsManage]),
        [TenantA] = new(
            Guid.Parse("d0000000-0000-0000-0000-000000000004"), DemoIds.TenantA, "Tenant A", Roles.TenantUser,
            [Permissions.ReservationsOwn]),
        [TenantB] = new(
            Guid.Parse("d0000000-0000-0000-0000-000000000005"), DemoIds.TenantB, "Tenant B", Roles.TenantUser,
            [Permissions.ReservationsOwn]),
        [Unauthorized] = new(
            Guid.Parse("d0000000-0000-0000-0000-000000000006"), null, "No permissions", Roles.Guest, [])
    };
}
