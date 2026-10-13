namespace Pyxis.Application;

public sealed record Actor(Guid Id, Guid? TenantId, IReadOnlySet<string> Permissions, IReadOnlySet<string> Roles, string CorrelationId)
{
    public void Require(string permission)
    {
        if (!Permissions.Contains(permission))
            throw new AppFault("FORBIDDEN", "Required permission is missing.", ErrorKind.Forbidden);
    }
    public Guid RequireTenant()
    {
        Require("reservations:own");
        return TenantId ?? throw new AppFault("TENANT_SCOPE_DENIED", "Verified tenant scope is required.", ErrorKind.Forbidden);
    }
    public void ZoneAccess(string accessClass, string permission, string roles)
    {
        if (accessClass == "Open")
            return;
        Require(permission);
        if (roles.Length > 0 && !roles.Split(',').Any(Roles.Contains))
            throw new AppFault("ZONE_RESTRICTED", "Zone role is restricted.", ErrorKind.Forbidden);
    }
}
public interface IActorContext
{
    Actor Current
    {
        get;
    }
}
public interface IUnitOfWork
{
    Task<T> Write<T>(Actor actor, string action, Func<CancellationToken, Task<T>> operation, CancellationToken cancellationToken, Guid? resourceId = null);
    Task<T> Read<T>(Func<CancellationToken, Task<T>> query, CancellationToken cancellationToken);
}
public interface IIdentityLookup
{
    Task<Pyxis.Contracts.IdentityRefDto?> Find(Guid id, CancellationToken cancellationToken);
}
public interface IAssetCatalogPort
{
    Task<Pyxis.Contracts.AssetPlacementContract?> Find(Guid id, CancellationToken cancellationToken);
}
public interface IReservationEntitlements
{
    Task<bool> CanReserve(Guid tenantId, Guid rackId, CancellationToken cancellationToken);
}

public sealed record AuditEnvelope(Guid ActorId, Guid? ActorTenantId, string Scope, string Action, Guid ResourceId, DateTimeOffset AtUtc, string CorrelationId, string Outcome);
public interface IAuditSink
{
    Task Append(AuditEnvelope envelope, CancellationToken cancellationToken);
}
public interface IAuditOutbox
{
    void Append(AuditEnvelope envelope);
}
