using Pyxis.Application.Racks;
using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Assets;

namespace Pyxis.Application.Assets;

// The authoritative answer to "what is this asset and may it be placed", served to the racks module.
public sealed class AssetPlacementCatalog(IAssetsRepository repo, IAssetCatalogAvailability availability) : IAssetCatalogPort
{
    public async Task<AssetPlacementContract?> Find(Guid id, CancellationToken ct)
    {
        if (!availability.IsAvailable)
            throw new AppFault(ErrorCodes.AssetLookupUnavailable, "Asset catalog is unavailable.", ErrorKind.Unavailable);
        var asset = await repo.Asset(id, ct);
        if (asset is null)
            return null;
        var status = asset.CanUsePlacement ? AssetPlacementStatus.Installable : asset.Status.ToString();
        return new(
            asset.Id, asset.Name, asset.HeightU, asset.WeightKg, asset.PurposeNames(), status,
            asset.OwnerTenantId, CanInstallNew: asset.Status == LifecycleStatus.Received);
    }
}
