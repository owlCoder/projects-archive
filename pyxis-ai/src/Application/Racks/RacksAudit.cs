using Pyxis.Application.Auditing;

namespace Pyxis.Application.Racks;

internal static class RacksAudit
{
    public static readonly AuditAction RackCreated = AuditAction.Platform("racks.create");
    public static readonly AuditAction RackUpdated = AuditAction.Platform("racks.update");
    public static readonly AuditAction RackStatusChanged = AuditAction.Platform("racks.status");
    public static readonly AuditAction Reserved = AuditAction.Platform("racks.reserve");
    public static readonly AuditAction ReservedOwn = AuditAction.Tenant("racks.reserve-own");
    public static readonly AuditAction Cancelled = AuditAction.Platform("racks.cancel");
    public static readonly AuditAction CancelledOwn = AuditAction.Tenant("racks.cancel-own");
    public static readonly AuditAction Installed = AuditAction.Platform("racks.install");
    public static readonly AuditAction FulfilledOwn = AuditAction.Tenant("racks.fulfil-own");
    public static readonly AuditAction Moved = AuditAction.Platform("racks.move");
    public static readonly AuditAction MovedOwn = AuditAction.Tenant("racks.move-own");
}
