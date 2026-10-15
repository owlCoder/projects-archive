namespace Pyxis.Domain.Assets;

public sealed class AssetComponent : Entity
{
    private AssetComponent()
    {
    }

    public AssetComponent(Guid assetId, string slot, string name, ComponentType type, string? serial, int quantity)
    {
        if (quantity is < 1 or > 1024)
            throw new RuleViolation(ErrorCodes.ComponentQuantityInvalid, "Quantity must be 1–1024.");
        AssetId = assetId;
        Slot = Text.Code(slot);
        Name = Text.Required(name);
        Type = type;
        SerialNumber = Asset.NormalizeSerial(serial);
        Quantity = quantity;
    }

    public Guid AssetId { get; private set; }
    public string Slot { get; private set; } = "";
    public string Name { get; private set; } = "";
    public ComponentType Type { get; private set; }
    public string? SerialNumber { get; private set; }
    public int Quantity { get; private set; }
}
