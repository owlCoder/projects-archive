using Microsoft.EntityFrameworkCore;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Assets;
namespace Pyxis.Database.Assets;

internal static class AssetsModel
{
    internal static void Configure(ModelBuilder model)
    {
        var asset = ModelDefaults.Table<Asset>(model, "assets", "assets");
        asset.HasIndex(x => x.Code).IsUnique().HasDatabaseName("uq_assets_code");
        asset.HasIndex(x => x.SerialNumber).IsUnique().HasDatabaseName("uq_assets_serial");
        asset.Property(x => x.SerialNumber).HasMaxLength(100);
        asset.Property(x => x.Name).HasMaxLength(200);
        asset.Property(x => x.Type).HasConversion<string>().HasMaxLength(40);
        asset.Property(x => x.Status).HasConversion<string>().HasMaxLength(40);
        asset.Property(x => x.WeightKg).HasPrecision(12, 2);
        asset.Property(x => x.AllowedPurposes).HasMaxLength(100);
        asset.ToTable(t => t.HasCheckConstraint("ck_asset_dimensions", "\"HeightU\" BETWEEN 1 AND 60 AND (\"WeightKg\" IS NULL OR \"WeightKg\" >= 0)"));
        var component = ModelDefaults.Table<AssetComponent>(model, "asset_components", "assets");
        component.HasOne<Asset>().WithMany().HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        component.Property(x => x.Type).HasConversion<string>().HasMaxLength(40);
        component.Property(x => x.SerialNumber).HasMaxLength(100);
        component.Property(x => x.Slot).HasMaxLength(40);
        component.HasIndex(x => new { x.AssetId, x.Slot }).IsUnique().HasDatabaseName("uq_component_slot");
        component.HasIndex(x => x.SerialNumber).IsUnique().HasDatabaseName("uq_component_serial");
        var rma = ModelDefaults.Table<RmaCase>(model, "rma_cases", "assets");
        rma.HasOne<Asset>().WithMany().HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        rma.Property(x => x.Status).HasConversion<string>().HasMaxLength(40);
        rma.Property(x => x.Reference).HasMaxLength(40);
        rma.HasIndex(x => x.Reference).IsUnique().HasDatabaseName("uq_rma_reference");
        rma.HasIndex(x => x.AssetId).IsUnique().HasFilter("\"Status\" <> 'Resolved'").HasDatabaseName("uq_rma_active_asset");
        var history = ModelDefaults.Table<AssetChange>(model, "asset_changes", "assets");
        history.HasOne<Asset>().WithMany().HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        history.Property(x => x.Before).HasConversion<string>().HasMaxLength(40);
        history.Property(x => x.After).HasConversion<string>().HasMaxLength(40);
        history.Property(x => x.Action).HasMaxLength(100);
        history.Property(x => x.CorrelationId).HasMaxLength(100);
        history.HasIndex(x => new { x.AssetId, x.AtUtc });
    }
}
