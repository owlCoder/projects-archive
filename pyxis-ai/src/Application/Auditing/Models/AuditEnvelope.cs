namespace Pyxis.Application.Auditing;

public sealed record AuditEnvelope(
    Guid ActorId,
    Guid? ActorTenantId,
    string Scope,
    string Action,
    Guid ResourceId,
    DateTimeOffset AtUtc,
    string CorrelationId,
    string Outcome)
{
    public const string Succeeded = "Succeeded";
}
