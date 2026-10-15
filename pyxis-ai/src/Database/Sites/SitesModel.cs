using Microsoft.EntityFrameworkCore;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Sites;

namespace Pyxis.Database.Sites;

internal static class SitesModel
{
    internal static void Configure(ModelBuilder model)
    {
        var region = ModelDefaults.Table<Region>(model, "geo_regions", Schemas.Sites);
        region.HasIndex(x => x.Code).IsUnique().HasDatabaseName(UniqueConstraints.RegionCode);

        var site = ModelDefaults.Table<Site>(model, "data_center_sites", Schemas.Sites);
        site.HasIndex(x => x.Code).IsUnique().HasDatabaseName(UniqueConstraints.SiteCode);
        site.Property(x => x.Status).AsText();
        site.Property(x => x.Criticality).AsText();
        site.HasOne<Region>().WithMany().HasForeignKey(x => x.RegionId).OnDelete(DeleteBehavior.Restrict);

        var facility = ModelDefaults.Table<Facility>(model, "facilities", Schemas.Sites);
        facility.HasIndex(x => new { x.SiteId, x.Code }).IsUnique().HasDatabaseName(UniqueConstraints.FacilityCode);
        facility.HasOne<Site>().WithMany().HasForeignKey(x => x.SiteId).OnDelete(DeleteBehavior.Restrict);

        var building = ModelDefaults.Table<Building>(model, "buildings", Schemas.Sites);
        building.HasIndex(x => new { x.FacilityId, x.Code }).IsUnique().HasDatabaseName(UniqueConstraints.BuildingCode);
        building.HasOne<Facility>().WithMany().HasForeignKey(x => x.FacilityId).OnDelete(DeleteBehavior.Restrict);

        var responsibility = ModelDefaults.Table<Responsibility>(model, "site_responsibilities", Schemas.Sites);
        responsibility.HasOne<Site>().WithMany().HasForeignKey(x => x.SiteId).OnDelete(DeleteBehavior.Restrict);
        responsibility.HasIndex(x => new { x.SiteId, x.IdentityRef }).IsUnique();

        var plan = ModelDefaults.Table<ContinuityPlan>(model, "continuity_plans", Schemas.Sites);
        plan.HasOne<Site>().WithMany().HasForeignKey(x => x.SiteId).OnDelete(DeleteBehavior.Restrict);
        plan.HasIndex(x => new { x.SiteId, x.Revision }).IsUnique();
    }
}
