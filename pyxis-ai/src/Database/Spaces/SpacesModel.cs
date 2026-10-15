using Microsoft.EntityFrameworkCore;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Sites;
using Pyxis.Domain.Spaces;

namespace Pyxis.Database.Spaces;

internal static class SpacesModel
{
    private const int ClimatePrecision = 6;
    private const int ClimateScale = 2;

    internal static void Configure(ModelBuilder model)
    {
        var room = ModelDefaults.Table<Room>(model, "rooms", Schemas.Spaces);
        room.HasIndex(x => new { x.BuildingId, x.Code }).IsUnique().HasDatabaseName(UniqueConstraints.RoomCode);
        room.HasOne<Building>().WithMany().HasForeignKey(x => x.BuildingId).OnDelete(DeleteBehavior.Restrict);

        var zone = ModelDefaults.Table<Zone>(model, "zones", Schemas.Spaces);
        zone.HasIndex(x => new { x.RoomId, x.Code }).IsUnique().HasDatabaseName(UniqueConstraints.ZoneCode);
        zone.HasOne<Room>().WithMany().HasForeignKey(x => x.RoomId).OnDelete(DeleteBehavior.Restrict);
        zone.Property(x => x.Purpose).AsText();
        zone.Property(x => x.Aisle).AsText();
        zone.Property(x => x.AccessClass).AsText();
        zone.Property(x => x.TemperatureMinC).HasPrecision(ClimatePrecision, ClimateScale);
        zone.Property(x => x.TemperatureMaxC).HasPrecision(ClimatePrecision, ClimateScale);
        zone.Property(x => x.HumidityMinPct).HasPrecision(ClimatePrecision, ClimateScale);
        zone.Property(x => x.HumidityMaxPct).HasPrecision(ClimatePrecision, ClimateScale);

        var plan = ModelDefaults.Table<ExpansionPlan>(model, "space_expansion_plans", Schemas.Spaces);
        plan.HasOne<Building>().WithMany().HasForeignKey(x => x.BuildingId).OnDelete(DeleteBehavior.Restrict);
        plan.Property(x => x.Status).AsText();
        plan.Property(x => x.Purpose).AsText();
        plan.Property(x => x.AreaM2).HasPrecision(ModelDefaults.QuantityPrecision, ModelDefaults.QuantityScale);
    }
}
