namespace Pyxis.Domain.Security;

// Permission claims issued by the identity provider; a zone may also name one as its entry requirement.
public static class Permissions
{
    public const string InfrastructureRead = "infrastructure:read";
    public const string InfrastructureManage = "infrastructure:manage";
    public const string ZoneRestrictedManage = "zone:restricted:manage";
    public const string AssetsRead = "assets:read";
    public const string AssetsManage = "assets:manage";
    public const string ReservationsOwn = "reservations:own";
}
