using Microsoft.EntityFrameworkCore;
using Pyxis.Domain.Racks;
using Pyxis.Domain.Assets;
using Pyxis.Domain.Spaces;
using Pyxis.Database.Persistence;
namespace Pyxis.Database.Racks;

internal static class RacksModel
{
    internal static void Configure(ModelBuilder model)
    {
        var rack = ModelDefaults.Table<Rack>(model, "racks", "racks");
        rack.HasIndex(x => new { x.ZoneId, x.Code }).IsUnique().HasDatabaseName("uq_racks_code");
        rack.HasOne<Zone>().WithMany().HasForeignKey(x => x.ZoneId).OnDelete(DeleteBehavior.Restrict);
        rack.Property(x => x.WeightLimitKg).HasPrecision(12, 2);
        rack.ToTable(t => t.HasCheckConstraint("ck_rack_height", "\"HeightU\" BETWEEN 1 AND 60"));
        var reservation = ModelDefaults.Table<RackReservation>(model, "rack_reservations", "racks");
        reservation.HasOne<Rack>().WithMany().HasForeignKey(x => x.RackId).OnDelete(DeleteBehavior.Restrict);
        reservation.HasIndex(x => new { x.ActorId, x.RequestKey }).IsUnique().HasDatabaseName("uq_reservation_request_key");
        reservation.HasIndex(x => new { x.TenantId, x.Status });
        reservation.HasIndex(x => new { x.RackId, x.StartU });
        reservation.HasIndex(x => new { x.RackId, x.Status, x.FromUtc, x.UntilUtc }).HasDatabaseName("ix_reservation_active_window");
        reservation.Property(x => x.Status).HasConversion<string>().HasMaxLength(40);
        reservation.Property(x => x.OwnerScope).HasConversion<string>().HasMaxLength(40);
        reservation.Property(x => x.RequestKey).HasMaxLength(100);
        reservation.ToTable(t => { t.HasCheckConstraint("ck_reservation_range", "\"StartU\" >= 1 AND \"HeightU\" >= 1 AND \"FromUtc\" < \"UntilUtc\""); t.HasCheckConstraint("ck_reservation_owner", "(\"OwnerScope\" = 'Tenant' AND \"TenantId\" IS NOT NULL) OR (\"OwnerScope\" = 'Platform' AND \"TenantId\" IS NULL)"); });
        var placement = ModelDefaults.Table<RackPlacement>(model, "rack_placements", "racks");
        placement.HasOne<Rack>().WithMany().HasForeignKey(x => x.RackId).OnDelete(DeleteBehavior.Restrict);
        placement.HasOne<Asset>().WithMany().HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        placement.HasIndex(x => x.AssetId).IsUnique().HasDatabaseName("uq_asset_placement");
        placement.HasIndex(x => new { x.RackId, x.StartU });
        placement.Property(x => x.WeightKg).HasPrecision(12, 2);
        placement.ToTable(t => t.HasCheckConstraint("ck_placement_range", "\"StartU\" >= 1 AND \"HeightU\" >= 1 AND (\"WeightKg\" IS NULL OR \"WeightKg\" >= 0)"));
    }
}
