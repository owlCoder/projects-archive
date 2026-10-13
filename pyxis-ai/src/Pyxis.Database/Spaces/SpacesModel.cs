using Microsoft.EntityFrameworkCore;
using Pyxis.Domain.Sites;
using Pyxis.Domain.Spaces;
using Pyxis.Database.Persistence;
namespace Pyxis.Database.Spaces;

internal static class SpacesModel
{
    internal static void Configure(ModelBuilder model)
    {
        var room = ModelDefaults.Table<Room>(model, "rooms", "spaces");
        room.HasIndex(x => new { x.BuildingId, x.Code }).IsUnique().HasDatabaseName("uq_rooms_code");
        room.HasOne<Building>().WithMany().HasForeignKey(x => x.BuildingId).OnDelete(DeleteBehavior.Restrict);
        var zone = ModelDefaults.Table<Zone>(model, "zones", "spaces");
        zone.HasIndex(x => new { x.RoomId, x.Code }).IsUnique().HasDatabaseName("uq_zones_code");
        zone.HasOne<Room>().WithMany().HasForeignKey(x => x.RoomId).OnDelete(DeleteBehavior.Restrict);
        zone.Property(x => x.Purpose).HasConversion<string>().HasMaxLength(40);
        zone.Property(x => x.Aisle).HasConversion<string>().HasMaxLength(40);
        zone.Property(x => x.AccessClass).HasConversion<string>().HasMaxLength(40);
        zone.Property(x => x.TemperatureMinC).HasPrecision(6, 2);
        zone.Property(x => x.TemperatureMaxC).HasPrecision(6, 2);
        zone.Property(x => x.HumidityMinPct).HasPrecision(6, 2);
        zone.Property(x => x.HumidityMaxPct).HasPrecision(6, 2);
        var plan = ModelDefaults.Table<ExpansionPlan>(model, "space_expansion_plans", "spaces");
        plan.HasOne<Building>().WithMany().HasForeignKey(x => x.BuildingId).OnDelete(DeleteBehavior.Restrict);
        plan.Property(x => x.Status).HasConversion<string>().HasMaxLength(40);
        plan.Property(x => x.Purpose).HasConversion<string>().HasMaxLength(40);
        plan.Property(x => x.AreaM2).HasPrecision(12, 2);
    }
}
