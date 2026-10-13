using Microsoft.EntityFrameworkCore;
using Pyxis.Domain.Sites;
using Pyxis.Database.Persistence;
namespace Pyxis.Database.Sites;

internal static class SitesModel
{
    internal static void Configure(ModelBuilder model)
    {
        var region = ModelDefaults.Table<Region>(model, "geo_regions", "sites");
        region.HasIndex(x => x.Code).IsUnique().HasDatabaseName("uq_regions_code");
        var site = ModelDefaults.Table<Site>(model, "data_center_sites", "sites");
        site.HasIndex(x => x.Code).IsUnique().HasDatabaseName("uq_sites_code");
        site.Property(x => x.Status).HasConversion<string>().HasMaxLength(40);
        site.Property(x => x.Criticality).HasConversion<string>().HasMaxLength(40);
        site.HasOne<Region>().WithMany().HasForeignKey(x => x.RegionId).OnDelete(DeleteBehavior.Restrict);
        var facility = ModelDefaults.Table<Facility>(model, "facilities", "sites");
        facility.HasIndex(x => new { x.SiteId, x.Code }).IsUnique().HasDatabaseName("uq_facilities_code");
        facility.HasOne<Site>().WithMany().HasForeignKey(x => x.SiteId).OnDelete(DeleteBehavior.Restrict);
        var building = ModelDefaults.Table<Building>(model, "buildings", "sites");
        building.HasIndex(x => new { x.FacilityId, x.Code }).IsUnique().HasDatabaseName("uq_buildings_code");
        building.HasOne<Facility>().WithMany().HasForeignKey(x => x.FacilityId).OnDelete(DeleteBehavior.Restrict);
        var responsibility = ModelDefaults.Table<Responsibility>(model, "site_responsibilities", "sites");
        responsibility.HasOne<Site>().WithMany().HasForeignKey(x => x.SiteId).OnDelete(DeleteBehavior.Restrict);
        responsibility.HasIndex(x => new { x.SiteId, x.IdentityRef }).IsUnique();
        var plan = ModelDefaults.Table<ContinuityPlan>(model, "continuity_plans", "sites");
        plan.HasOne<Site>().WithMany().HasForeignKey(x => x.SiteId).OnDelete(DeleteBehavior.Restrict);
        plan.HasIndex(x => new { x.SiteId, x.Revision }).IsUnique();
    }
}
