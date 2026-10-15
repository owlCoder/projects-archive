using Pyxis.Application.Auditing;

namespace Pyxis.Application.Spaces;

internal static class SpacesAudit
{
    public static readonly AuditAction RoomCreated = AuditAction.Platform("rooms.create");
    public static readonly AuditAction RoomUpdated = AuditAction.Platform("rooms.update");
    public static readonly AuditAction RoomStatusChanged = AuditAction.Platform("rooms.status");
    public static readonly AuditAction ZoneCreated = AuditAction.Platform("zones.create");
    public static readonly AuditAction ZoneUpdated = AuditAction.Platform("zones.update");
    public static readonly AuditAction ZoneAisleChanged = AuditAction.Platform("zones.aisle");
    public static readonly AuditAction ZoneAccessChanged = AuditAction.Platform("zones.access");
    public static readonly AuditAction ZoneStatusChanged = AuditAction.Platform("zones.status");
    public static readonly AuditAction ExpansionCreated = AuditAction.Platform("expansions.create");
    public static readonly AuditAction ExpansionApproved = AuditAction.Platform("expansions.approve");
    public static readonly AuditAction ExpansionApplied = AuditAction.Platform("expansions.apply");
}
