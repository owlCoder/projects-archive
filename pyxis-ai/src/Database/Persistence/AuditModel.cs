using Microsoft.EntityFrameworkCore;

namespace Pyxis.Database.Persistence;

internal static class AuditModel
{
    internal static void Configure(ModelBuilder model)
    {
        var audit = model.Entity<AuditRow>();
        audit.ToTable("audit_events", Schemas.Audit);
        audit.HasKey(x => x.Id);
        audit.Property(x => x.Action).HasMaxLength(100);
        audit.Property(x => x.CorrelationId).HasMaxLength(100);
        audit.Property(x => x.Scope).HasMaxLength(40);
        audit.Property(x => x.Outcome).HasMaxLength(40);
    }
}
