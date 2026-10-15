using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Spaces;

namespace Pyxis.Application.Spaces;

// A restricted zone needs its named permission and, when a role list is set, one of those roles.
public static class ZoneAccess
{
    public static void RequireAccess(this Actor actor, Zone zone) =>
        Require(actor, zone.AccessClass.ToString(), zone.RequiredPermission, zone.AllowedRoles);

    public static void RequireAccess(this Actor actor, ZoneReadContract zone) =>
        Require(actor, zone.AccessClass, zone.RequiredPermission, zone.AllowedRoles);

    public static bool CanAccess(this Actor actor, Zone zone) =>
        IsAllowed(actor, zone.AccessClass.ToString(), zone.RequiredPermission, zone.AllowedRoles);

    public static bool CanAccess(this Actor actor, ZoneReadContract zone) =>
        IsAllowed(actor, zone.AccessClass, zone.RequiredPermission, zone.AllowedRoles);

    public static void Require(Actor actor, string accessClass, string requiredPermission, string allowedRoles)
    {
        if (IsOpen(accessClass))
            return;
        actor.Require(requiredPermission);
        if (!HasAllowedRole(actor, allowedRoles))
            throw new AppFault(ErrorCodes.ZoneRestricted, "Zone role is restricted.", ErrorKind.Forbidden);
    }

    private static bool IsAllowed(Actor actor, string accessClass, string requiredPermission, string allowedRoles) =>
        IsOpen(accessClass) || actor.Has(requiredPermission) && HasAllowedRole(actor, allowedRoles);

    private static bool IsOpen(string accessClass) => accessClass == nameof(AccessClass.Open);

    private static bool HasAllowedRole(Actor actor, string allowedRoles)
    {
        var roles = ZoneAccessPolicy.ParseRoles(allowedRoles);
        return roles.Count == 0 || actor.HasAnyRole(roles);
    }
}
