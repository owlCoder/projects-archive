namespace Pyxis.Application.Assets;

// Entry names in an asset's history; they are returned to clients and persisted, so they must stay stable.
internal static class AssetChangeActions
{
    public const string Received = "Received";
    public const string InventoryUpdated = "InventoryUpdated";
    public const string StatusChanged = "StatusChanged";
    public const string Installed = "Installed";
    public const string Moved = "Moved";
    public const string Retired = "Retired";
    public const string Decommissioned = "Decommissioned";
    public const string ComponentAdded = "ComponentAdded";
    public const string ComponentRemoved = "ComponentRemoved";
    public const string RmaOpened = "RmaOpened";
    public const string RmaShipped = "RmaShipped";
    public const string RmaResolved = "RmaResolved";
}
