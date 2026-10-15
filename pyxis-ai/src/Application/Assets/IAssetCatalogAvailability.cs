namespace Pyxis.Application.Assets;

// Deployment switch for the asset catalog integration; when it is off, lookups fail as unavailable instead of guessing.
public interface IAssetCatalogAvailability
{
    bool IsAvailable { get; }
}
