using Pyxis.Application.Auditing;

namespace Pyxis.Database.Persistence;

public sealed class AuditOutbox(PyxisDbContext db) : IAuditOutbox
{
    public void Append(AuditEnvelope envelope) =>
        db.AuditEvents.Add(new AuditRow
        {
            ActorId = envelope.ActorId,
            ActorTenantId = envelope.ActorTenantId,
            Scope = envelope.Scope,
            Action = envelope.Action,
            ResourceId = envelope.ResourceId,
            AtUtc = envelope.AtUtc,
            CorrelationId = envelope.CorrelationId,
            Outcome = envelope.Outcome
        });
}
