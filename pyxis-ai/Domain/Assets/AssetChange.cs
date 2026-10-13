namespace Pyxis.Domain.Assets;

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
        Detail = Text.Required(detail, Text.DocumentMaxLength);
        ActorId = actorId;
        Utc.Require(atUtc);
        AtUtc = atUtc;
        CorrelationId = correlationId;
    }

    public Guid AssetId { get; private set; }
    public string Action { get; private set; } = "";
    public LifecycleStatus Before { get; private set; }
    public LifecycleStatus After { get; private set; }
    public string Detail { get; private set; } = "";
    public Guid ActorId { get; private set; }
    public DateTimeOffset AtUtc { get; private set; }
    public string CorrelationId { get; private set; } = "";
}
