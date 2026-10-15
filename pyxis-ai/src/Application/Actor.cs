using Pyxis.Domain;
using Permission = Pyxis.Domain.Security.Permissions;

namespace Pyxis.Application;

// The verified caller. Every value comes from the authenticated principal, never from request bodies or headers.
public sealed record Actor(Guid Id, Guid? TenantId, IReadOnlySet<string> Permissions, IReadOnlySet<string> Roles, string CorrelationId)
{
    public bool Has(string permission) => Permissions.Contains(permission);

    public void Require(string permission)
    {
        if (!Has(permission))
            throw new AppFault(ErrorCodes.Forbidden, "Required permission is missing.", ErrorKind.Forbidden);
    }

    public Guid RequireTenant()
    {
        Require(Permission.ReservationsOwn);
        return TenantId ?? throw new AppFault(ErrorCodes.TenantScopeDenied, "Verified tenant scope is required.", ErrorKind.Forbidden);
    }

    public bool HasAnyRole(IEnumerable<string> roles) => roles.Any(Roles.Contains);
}
