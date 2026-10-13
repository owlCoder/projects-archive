using Pyxis.Application.Auditing;

namespace Pyxis.Application.Assets;

internal static class AssetsAudit
{
    public static readonly AuditAction Received = AuditAction.Platform("assets.receive");
    public static readonly AuditAction Imported = AuditAction.Platform("assets.import");
    public static readonly AuditAction InventoryUpdated = AuditAction.Platform("assets.inventory.update");
    public static readonly AuditAction StatusChanged = AuditAction.Platform("assets.status");
    public static readonly AuditAction Retired = AuditAction.Platform("assets.retire");
    public static readonly AuditAction Decommissioned = AuditAction.Platform("assets.decommission");
    public static readonly AuditAction ComponentAdded = AuditAction.Platform("assets.components.add");
    public static readonly AuditAction ComponentRemoved = AuditAction.Platform("assets.components.remove");
    public static readonly AuditAction RmaOpened = AuditAction.Platform("assets.rma.open");
    public static readonly AuditAction RmaShipped = AuditAction.Platform("assets.rma.ship");
    public static readonly AuditAction RmaResolved = AuditAction.Platform("assets.rma.resolve");
}
