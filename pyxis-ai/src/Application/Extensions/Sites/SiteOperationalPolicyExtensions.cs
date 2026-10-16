using Pyxis.Domain;

namespace Pyxis.Application.Sites;

public static class SiteOperationalPolicyExtensions
{
    // New rooms, zones and plans are refused while anything above the building is closed or inactive.
    public static async Task RequireOperationalBuilding(this ISiteOperationalPolicy sites, Guid buildingId, CancellationToken ct)
    {
        var parent = await sites.ByBuilding(buildingId, ct);
        Flow.Require(parent.IsPlacementAllowed, ErrorCodes.SiteClosed, "Parent site is not operational.");
    }
}
