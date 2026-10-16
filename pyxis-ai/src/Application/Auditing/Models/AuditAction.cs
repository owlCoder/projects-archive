namespace Pyxis.Application.Auditing;

public sealed record AuditAction(string Name, AuditScope Scope)
{
    public static AuditAction Platform(string name) => new(name, AuditScope.Platform);

    public static AuditAction Tenant(string name) => new(name, AuditScope.Tenant);
}
