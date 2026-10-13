using Microsoft.EntityFrameworkCore;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Assets;
using Pyxis.Domain.Racks;
using Pyxis.Domain.Spaces;

namespace Pyxis.Database.Racks;

internal static class RacksModel
{
    internal static void Configure(ModelBuilder model)
    {
        var rack = ModelDefaults.Table<Rack>(model, "racks", Schemas.Racks);
        rack.HasIndex(x => new { x.ZoneId, x.Code }).IsUnique().HasDatabaseName(UniqueConstraints.RackCode);
        rack.HasOne<Zone>().WithMany().HasForeignKey(x => x.ZoneId).OnDelete(DeleteBehavior.Restrict);
        rack.Property(x => x.WeightLimitKg).HasPrecision(ModelDefaults.QuantityPrecision, ModelDefaults.QuantityScale);
        rack.ToTable(t => t.HasCheckConstraint("ck_rack_height", "\"HeightU\" BETWEEN 1 AND 60"));

        var reservation = ModelDefaults.Table<RackReservation>(model, "rack_reservations", Schemas.Racks);
        reservation.HasOne<Rack>().WithMany().HasForeignKey(x => x.RackId).OnDelete(DeleteBehavior.Restrict);
        reservation.HasIndex(x => new { x.ActorId, x.RequestKey }).IsUnique().HasDatabaseName(UniqueConstraints.ReservationRequestKey);
        reservation.HasIndex(x => new { x.TenantId, x.Status });
        reservation.HasIndex(x => new { x.RackId, x.StartU });
        reservation.HasIndex(x => new { x.RackId, x.Status, x.FromUtc, x.UntilUtc }).HasDatabaseName("ix_reservation_active_window");
        reservation.Property(x => x.Status).AsText();
        reservation.Property(x => x.OwnerScope).AsText();
        reservation.Property(x => x.RequestKey).HasMaxLength(RackReservation.RequestKeyMaxLength);
        reservation.ToTable(t =>
        {
            t.HasCheckConstraint("ck_reservation_range", "\"StartU\" >= 1 AND \"HeightU\" >= 1 AND \"FromUtc\" < \"UntilUtc\"");
            t.HasCheckConstraint(
                "ck_reservation_owner",
                "(\"OwnerScope\" = 'Tenant' AND \"TenantId\" IS NOT NULL) OR (\"OwnerScope\" = 'Platform' AND \"TenantId\" IS NULL)");
        });

        var placement = ModelDefaults.Table<RackPlacement>(model, "rack_placements", Schemas.Racks);
        placement.HasOne<Rack>().WithMany().HasForeignKey(x => x.RackId).OnDelete(DeleteBehavior.Restrict);
        placement.HasOne<Asset>().WithMany().HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        // One row per asset: the database itself guarantees an asset is never in two places.
        placement.HasIndex(x => x.AssetId).IsUnique().HasDatabaseName(UniqueConstraints.AssetPlacement);
        placement.HasIndex(x => new { x.RackId, x.StartU });
        placement.Property(x => x.WeightKg).HasPrecision(ModelDefaults.QuantityPrecision, ModelDefaults.QuantityScale);
        placement.ToTable(t => t.HasCheckConstraint(
            "ck_placement_range", "\"StartU\" >= 1 AND \"HeightU\" >= 1 AND (\"WeightKg\" IS NULL OR \"WeightKg\" >= 0)"));
    }
}
