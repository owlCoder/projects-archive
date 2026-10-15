using Pyxis.Application.Auditing;

namespace Pyxis.Application.Sites;

internal static class SitesAudit
{
    public static readonly AuditAction SiteCreated = AuditAction.Platform("sites.create");
    public static readonly AuditAction SiteUpdated = AuditAction.Platform("sites.update");
    public static readonly AuditAction SiteStatusChanged = AuditAction.Platform("sites.status");
    public static readonly AuditAction SiteCriticalityChanged = AuditAction.Platform("sites.criticality");
    public static readonly AuditAction SiteDeleted = AuditAction.Platform("sites.delete");
    public static readonly AuditAction RegionCreated = AuditAction.Platform("regions.create");
    public static readonly AuditAction RegionDeleted = AuditAction.Platform("regions.delete");
    public static readonly AuditAction FacilityCreated = AuditAction.Platform("facilities.create");
    public static readonly AuditAction BuildingCreated = AuditAction.Platform("buildings.create");
    public static readonly AuditAction ResponsiblesReplaced = AuditAction.Platform("sites.responsibles");
    public static readonly AuditAction ContinuityPlanPublished = AuditAction.Platform("sites.continuity");
}
