namespace Pyxis.Domain.Assets;

public sealed class Asset : Entity
{
    public const int SerialMaxLength = 100;
    public const int AllowedPurposesMaxLength = 100;
    private const char PurposeSeparator = ',';

    private Asset()
    {
    }

    public Asset(string code, string name, AssetType type, string? serialNumber, int heightU,
        decimal? weightKg, string allowedPurposes, DateTimeOffset receivedAtUtc, Guid? ownerTenantId = null)
    {
        Utc.Require(receivedAtUtc);
        if (!Measures.IsRackUnits(heightU))
            throw new RuleViolation(ErrorCodes.AssetHeightInvalid, "Height must be 1–60 U.");
        if (weightKg is { } kg && (kg < 0 || !Measures.IsKg(kg)))
            throw new RuleViolation(ErrorCodes.AssetWeightInvalid, "Mass must be nonnegative kg with at most two decimal places.");
        Code = Text.Code(code);
        Name = Text.Required(name);
        Type = type;
        SerialNumber = NormalizeSerial(serialNumber);
        HeightU = heightU;
        WeightKg = weightKg;
        AllowedPurposes = Text.Required(allowedPurposes, AllowedPurposesMaxLength);
        ReceivedAtUtc = receivedAtUtc;
        OwnerTenantId = ownerTenantId;
    }

    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public AssetType Type { get; private set; }
    public string? SerialNumber { get; private set; }
    public int HeightU { get; private set; }
    public decimal? WeightKg { get; private set; }
    public string AllowedPurposes { get; private set; } = "";
    public DateTimeOffset ReceivedAtUtc { get; private set; }
    public Guid? OwnerTenantId { get; private set; }
    public LifecycleStatus Status { get; private set; } = LifecycleStatus.Received;

    public bool CanUsePlacement =>
        Status is LifecycleStatus.Received or LifecycleStatus.Installed or LifecycleStatus.Operational or LifecycleStatus.Maintenance;

    public bool IsServer => Type is AssetType.Server or AssetType.GpuServer;

    public static string? NormalizeSerial(string? serial) =>
        string.IsNullOrWhiteSpace(serial) ? null : Text.Required(serial, SerialMaxLength).ToUpperInvariant();

    // Zone purposes are persisted as one comma-separated column; the caller supplies them in canonical order.
    public static string JoinPurposes(IEnumerable<string> purposes) => string.Join(PurposeSeparator, purposes);

    public IReadOnlyList<string> PurposeNames() => AllowedPurposes.Split(PurposeSeparator);

    public bool AllowsPurpose(string purpose) => PurposeNames().Contains(purpose);

    // The candidate has already passed the constructor invariants, so it is copied without revalidation.
    public void UpdateInventory(Asset next, long version)
    {
        RequireVersion(version);
        if (Status == LifecycleStatus.Decommissioned)
            InvalidTransition();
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
            InvalidTransition();
        Status = LifecycleStatus.Installed;
        Changed();
    }

    public void ChangeOperationalStatus(LifecycleStatus next, bool hasLocation, long version)
    {
        RequireVersion(version);
        if (!hasLocation)
            throw new RuleViolation(ErrorCodes.AssetLocationRequired, "A physical placement is required.", RuleKind.Conflict);
        var allowed = (Status, next) is (LifecycleStatus.Installed, LifecycleStatus.Operational)
            or (LifecycleStatus.Installed, LifecycleStatus.Maintenance)
            or (LifecycleStatus.Operational, LifecycleStatus.Maintenance)
            or (LifecycleStatus.Maintenance, LifecycleStatus.Operational);
        if (!allowed)
            InvalidTransition();
        Status = next;
        Changed();
    }

    public void Moved()
    {
        if (Status is not (LifecycleStatus.Installed or LifecycleStatus.Operational or LifecycleStatus.Maintenance))
            InvalidTransition();
        Changed();
    }

    public void Retire(long version)
    {
        RequireVersion(version);
        if (Status is LifecycleStatus.InRepair or LifecycleStatus.Retired or LifecycleStatus.Decommissioned)
            InvalidTransition();
        Status = LifecycleStatus.Retired;
        Changed();
    }

    public void Decommission(long version)
    {
        RequireVersion(version);
        if (Status != LifecycleStatus.Retired)
            InvalidTransition();
        Status = LifecycleStatus.Decommissioned;
        Changed();
    }

    public void CheckComponentChange()
    {
        if (!IsServer)
            throw new RuleViolation(ErrorCodes.ComponentAssetTypeInvalid, "Components belong to servers.");
        if (Status is not (LifecycleStatus.Received or LifecycleStatus.Maintenance))
            InvalidTransition();
    }

    public void OpenRma(long version)
    {
        RequireVersion(version);
        if (Status is LifecycleStatus.Retired or LifecycleStatus.Decommissioned or LifecycleStatus.InRepair)
            InvalidTransition();
        Status = LifecycleStatus.Maintenance;
        Changed();
    }

    public void ShipForRepair()
    {
        if (Status != LifecycleStatus.Maintenance)
            InvalidTransition();
        Status = LifecycleStatus.InRepair;
        Changed();
    }

    public void ReceiveRepair()
    {
        if (Status != LifecycleStatus.InRepair)
            InvalidTransition();
        Status = LifecycleStatus.Received;
        Changed();
    }

    private static void InvalidTransition() =>
        throw new RuleViolation(ErrorCodes.AssetTransitionInvalid, "Lifecycle transition is not allowed.", RuleKind.Conflict);
}
