namespace Pyxis.Domain.Assets;

public enum AssetType
{
    Server, GpuServer, StorageDevice, NetworkDevice, Other
}
public enum LifecycleStatus
{
    Received, Installed, Operational, Maintenance, InRepair, Retired, Decommissioned
}

public sealed class Asset : Entity
{
    private Asset()
    {
    }
    public Asset(string code, string name, AssetType type, string? serialNumber, int heightU,
        decimal? weightKg, string allowedPurposes, DateTimeOffset receivedAtUtc, Guid? ownerTenantId = null)
    {
        Text.Utc(receivedAtUtc);
        if (heightU is < 1 or > 60)
            throw new RuleViolation("ASSET_HEIGHT_INVALID", "Height must be 1–60 U.");
        if (weightKg < 0 || weightKg > 9999999999.99m || (weightKg.HasValue && decimal.Round(weightKg.Value, 2) != weightKg))
            throw new RuleViolation("ASSET_WEIGHT_INVALID", "Mass must be nonnegative kg with at most two decimal places.");
        Code = Text.Code(code);
        Name = Text.Required(name);
        Type = type;
        SerialNumber = NormalizeSerial(serialNumber);
        HeightU = heightU;
        WeightKg = weightKg;
        AllowedPurposes = Text.Required(allowedPurposes, 100);
        ReceivedAtUtc = receivedAtUtc;
        OwnerTenantId = ownerTenantId;
    }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public AssetType Type
    {
        get; private set;
    }
    public string? SerialNumber
    {
        get; private set;
    }
    public int HeightU
    {
        get; private set;
    }
    public decimal? WeightKg
    {
        get; private set;
    }
    public string AllowedPurposes { get; private set; } = "";
    public DateTimeOffset ReceivedAtUtc
    {
        get; private set;
    }
    public Guid? OwnerTenantId
    {
        get; private set;
    }
    public LifecycleStatus Status { get; private set; } = LifecycleStatus.Received;
    public bool CanUsePlacement => Status is LifecycleStatus.Received or LifecycleStatus.Installed or LifecycleStatus.Operational or LifecycleStatus.Maintenance;
    public static string? NormalizeSerial(string? serial) => string.IsNullOrWhiteSpace(serial) ? null : Text.Required(serial, 100).ToUpperInvariant();
    public void UpdateInventory(string code, string name, AssetType type, string? serial, int heightU, decimal? weightKg, string purposes, long version)
    {
        Text.Version(Version, version);
        if (Status == LifecycleStatus.Decommissioned)
            Invalid();
        var next = new Asset(code, name, type, serial, heightU, weightKg, purposes, ReceivedAtUtc, OwnerTenantId);
        Code = next.Code;
        Name = next.Name;
        Type = next.Type;
        SerialNumber = next.SerialNumber;
        HeightU = next.HeightU;
        WeightKg = next.WeightKg;
        AllowedPurposes = next.AllowedPurposes;
        Changed();
    }
    public void Install()
    {
        if (Status != LifecycleStatus.Received)
            Invalid();
        Status = LifecycleStatus.Installed;
        Changed();
    }
    public void ChangeOperationalStatus(LifecycleStatus next, bool hasLocation, long version)
    {
        Text.Version(Version, version);
        if (!hasLocation)
            throw new RuleViolation("ASSET_LOCATION_REQUIRED", "A physical placement is required.", RuleKind.Conflict);
        var allowed = (Status, next) is (LifecycleStatus.Installed, LifecycleStatus.Operational)
            or (LifecycleStatus.Installed, LifecycleStatus.Maintenance)
            or (LifecycleStatus.Operational, LifecycleStatus.Maintenance)
            or (LifecycleStatus.Maintenance, LifecycleStatus.Operational);
        if (!allowed)
            Invalid();
        Status = next;
        Changed();
    }
    public void Moved()
    {
        if (Status is not (LifecycleStatus.Installed or LifecycleStatus.Operational or LifecycleStatus.Maintenance))
            Invalid();
        Changed();
    }
    public void Retire(long version)
    {
        Text.Version(Version, version);
        if (Status is LifecycleStatus.InRepair or LifecycleStatus.Retired or LifecycleStatus.Decommissioned)
            Invalid();
        Status = LifecycleStatus.Retired;
        Changed();
    }
    public void Decommission(long version)
    {
        Text.Version(Version, version);
        if (Status != LifecycleStatus.Retired)
            Invalid();
        Status = LifecycleStatus.Decommissioned;
        Changed();
    }
    public void CheckComponentChange()
    {
        if (Type is not (AssetType.Server or AssetType.GpuServer))
            throw new RuleViolation("COMPONENT_ASSET_TYPE_INVALID", "Components belong to servers.");
        if (Status is not (LifecycleStatus.Received or LifecycleStatus.Maintenance))
            Invalid();
    }
    public void OpenRma(long version)
    {
        Text.Version(Version, version);
        if (Status is LifecycleStatus.Retired or LifecycleStatus.Decommissioned or LifecycleStatus.InRepair)
            Invalid();
        Status = LifecycleStatus.Maintenance;
        Changed();
    }
    public void ShipForRepair()
    {
        if (Status != LifecycleStatus.Maintenance)
            Invalid();
        Status = LifecycleStatus.InRepair;
        Changed();
    }
    public void ReceiveRepair()
    {
        if (Status != LifecycleStatus.InRepair)
            Invalid();
        Status = LifecycleStatus.Received;
        Changed();
    }
    private static void Invalid() => throw new RuleViolation("ASSET_TRANSITION_INVALID", "Lifecycle transition is not allowed.", RuleKind.Conflict);
}
