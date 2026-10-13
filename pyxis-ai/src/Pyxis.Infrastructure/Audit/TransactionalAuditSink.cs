using Pyxis.Application;
namespace Pyxis.Infrastructure.Audit;

public sealed class TransactionalAuditSink(IAuditOutbox outbox) : IAuditSink
{
    public Task Append(AuditEnvelope envelope, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        outbox.Append(envelope);
        return Task.CompletedTask;
    }
}
