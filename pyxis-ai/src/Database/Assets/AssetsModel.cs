using Microsoft.EntityFrameworkCore;
using Pyxis.Database.Persistence;
using Pyxis.Domain;
using Pyxis.Domain.Assets;

namespace Pyxis.Database.Assets;

internal static class AssetsModel
{
    private const int ReferenceMaxLength = 100;

    internal static void Configure(ModelBuilder model)
    {
        var asset = ModelDefaults.Table<Asset>(model, "assets", Schemas.Assets);
        asset.HasIndex(x => x.Code).IsUnique().HasDatabaseName(UniqueConstraints.AssetCode);
        asset.HasIndex(x => x.SerialNumber).IsUnique().HasDatabaseName(UniqueConstraints.AssetSerial);
        asset.Property(x => x.SerialNumber).HasMaxLength(Asset.SerialMaxLength);
        asset.Property(x => x.Name).HasMaxLength(Text.NameMaxLength);
        asset.Property(x => x.Type).AsText();
        asset.Property(x => x.Status).AsText();
        asset.Property(x => x.WeightKg).HasPrecision(ModelDefaults.QuantityPrecision, ModelDefaults.QuantityScale);
        asset.Property(x => x.AllowedPurposes).HasMaxLength(Asset.AllowedPurposesMaxLength);
        asset.ToTable(t => t.HasCheckConstraint(
            "ck_asset_dimensions", "\"HeightU\" BETWEEN 1 AND 60 AND (\"WeightKg\" IS NULL OR \"WeightKg\" >= 0)"));

        var component = ModelDefaults.Table<AssetComponent>(model, "asset_components", Schemas.Assets);
        component.HasOne<Asset>().WithMany().HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        component.Property(x => x.Type).AsText();
        component.Property(x => x.SerialNumber).HasMaxLength(Asset.SerialMaxLength);
        component.Property(x => x.Slot).HasMaxLength(Text.CodeMaxLength);
        component.HasIndex(x => new { x.AssetId, x.Slot }).IsUnique().HasDatabaseName(UniqueConstraints.ComponentSlot);
        component.HasIndex(x => x.SerialNumber).IsUnique().HasDatabaseName(UniqueConstraints.ComponentSerial);

        var rma = ModelDefaults.Table<RmaCase>(model, "rma_cases", Schemas.Assets);
        rma.HasOne<Asset>().WithMany().HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        rma.Property(x => x.Status).AsText();
        rma.Property(x => x.Reference).HasMaxLength(Text.CodeMaxLength);
        rma.HasIndex(x => x.Reference).IsUnique().HasDatabaseName(UniqueConstraints.RmaReference);
        // At most one unresolved RMA per asset, enforced even when two requests race.
        rma.HasIndex(x => x.AssetId).IsUnique().HasFilter("\"Status\" <> 'Resolved'").HasDatabaseName(UniqueConstraints.ActiveRmaPerAsset);

        var history = ModelDefaults.Table<AssetChange>(model, "asset_changes", Schemas.Assets);
        history.HasOne<Asset>().WithMany().HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        history.Property(x => x.Before).AsText();
        history.Property(x => x.After).AsText();
        history.Property(x => x.Action).HasMaxLength(ReferenceMaxLength);
        history.Property(x => x.CorrelationId).HasMaxLength(ReferenceMaxLength);
        history.HasIndex(x => new { x.AssetId, x.AtUtc });
    }
}
