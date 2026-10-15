namespace Pyxis.Application.Auditing;

// Stages the record in the caller's transaction so the audit row commits or rolls back with the change.
public interface IAuditOutbox
{
    void Append(AuditEnvelope envelope);
}
