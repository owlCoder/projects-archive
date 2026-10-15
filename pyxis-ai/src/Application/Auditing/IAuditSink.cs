namespace Pyxis.Application.Auditing;

public interface IAuditSink
{
    Task Append(AuditEnvelope envelope, CancellationToken cancellationToken);
}
