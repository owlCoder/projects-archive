using Pyxis.Application.Auditing;

namespace Pyxis.Infrastructure.Audit;

// Writes audit through the outbox of the current transaction so a change is never committed without its record.
public sealed class TransactionalAuditSink(IAuditOutbox outbox) : IAuditSink
{
    public Task Append(AuditEnvelope envelope, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        outbox.Append(envelope);
        return Task.CompletedTask;
    }
}
