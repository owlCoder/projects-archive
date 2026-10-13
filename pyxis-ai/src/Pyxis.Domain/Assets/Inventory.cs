namespace Pyxis.Domain.Assets;

public enum ComponentType
{
    Cpu, Gpu, Memory, Disk, Network, Other
}
public sealed class AssetComponent : Entity
{
    private AssetComponent()
    {
    }
    public AssetComponent(Guid assetId, string slot, string name, ComponentType type, string? serial, int quantity)
    {
        if (quantity is < 1 or > 1024)
            throw new RuleViolation("COMPONENT_QUANTITY_INVALID", "Quantity must be 1–1024.");
        AssetId = assetId;
        Slot = Text.Code(slot);
        Name = Text.Required(name);
        Type = type;
        SerialNumber = Asset.NormalizeSerial(serial);
        Quantity = quantity;
    }
    public Guid AssetId
    {
        get; private set;
    }
    public string Slot { get; private set; } = "";
    public string Name { get; private set; } = "";
    public ComponentType Type
    {
        get; private set;
    }
    public string? SerialNumber
    {
        get; private set;
    }
    public int Quantity
    {
        get; private set;
    }
}
public enum RmaStatus
{
    Open, Shipped, Resolved
}
public sealed class RmaCase : Entity
{
    private RmaCase()
    {
    }
    public RmaCase(Guid assetId, string reference, string reason, DateTimeOffset atUtc)
    {
        Text.Utc(atUtc);
        AssetId = assetId;
        Reference = Text.Code(reference);
        Reason = Text.Required(reason, 2000);
        OpenedAtUtc = atUtc;
    }
    public Guid AssetId
    {
        get; private set;
    }
    public string Reference { get; private set; } = "";
    public string Reason { get; private set; } = "";
    public DateTimeOffset OpenedAtUtc
    {
        get; private set;
    }
    public RmaStatus Status
    {
        get; private set;
    }
    public string? Resolution
    {
        get; private set;
    }
    public DateTimeOffset? ResolvedAtUtc
    {
        get; private set;
    }
    public void Ship(long version)
    {
        Text.Version(Version, version);
        if (Status != RmaStatus.Open)
            Invalid();
        Status = RmaStatus.Shipped;
        Changed();
    }
    public void Resolve(string resolution, DateTimeOffset atUtc, long version)
    {
        Text.Version(Version, version);
        Text.Utc(atUtc);
        if (Status != RmaStatus.Shipped)
            Invalid();
        var text = Text.Required(resolution, 2000);
        Resolution = text;
        ResolvedAtUtc = atUtc;
        Status = RmaStatus.Resolved;
        Changed();
    }
    private static void Invalid() => throw new RuleViolation("RMA_TRANSITION_INVALID", "RMA transition is not allowed.", RuleKind.Conflict);
}
public sealed class AssetChange : Entity
{
    private AssetChange()
    {
    }
    public AssetChange(Guid assetId, string action, LifecycleStatus before, LifecycleStatus after,
        string detail, Guid actorId, DateTimeOffset atUtc, string correlationId)
    {
        AssetId = assetId;
        Action = action;
        Before = before;
        After = after;
        Detail = Text.Required(detail, 10000);
        ActorId = actorId;
        Text.Utc(atUtc);
        AtUtc = atUtc;
        CorrelationId = correlationId;
    }
    public Guid AssetId
    {
        get; private set;
    }
    public string Action { get; private set; } = "";
    public LifecycleStatus Before
    {
        get; private set;
    }
    public LifecycleStatus After
    {
        get; private set;
    }
    public string Detail { get; private set; } = "";
    public Guid ActorId
    {
        get; private set;
    }
    public DateTimeOffset AtUtc
    {
        get; private set;
    }
    public string CorrelationId { get; private set; } = "";
}
