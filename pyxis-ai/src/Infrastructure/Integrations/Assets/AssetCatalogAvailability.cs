using Pyxis.Application.Assets;

namespace Pyxis.Infrastructure.ExternalAssets;

// The catalog answers only when the integration is enabled and, in development, the demo failure switch is not thrown.
public sealed class AssetCatalogAvailability(bool isEnabled, DemoAssetCatalog? demoSwitch = null) : IAssetCatalogAvailability
{
    public bool IsAvailable => isEnabled && demoSwitch?.IsAvailable != false;
}
