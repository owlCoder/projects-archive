namespace Pyxis.Database.Persistence;

public sealed class AuditRow
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ActorId { get; set; }
    public Guid? ActorTenantId { get; set; }
    public string Scope { get; set; } = "";
    public string Action { get; set; } = "";
    public Guid ResourceId { get; set; }
    public DateTimeOffset AtUtc { get; set; }
    public string CorrelationId { get; set; } = "";
    public string Outcome { get; set; } = "";
}
