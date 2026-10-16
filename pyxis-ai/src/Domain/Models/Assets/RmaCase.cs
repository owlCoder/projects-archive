namespace Pyxis.Domain.Assets;

public sealed class RmaCase : Entity
{
    private RmaCase()
    {
    }

    public RmaCase(Guid assetId, string reference, string reason, DateTimeOffset atUtc)
    {
        Utc.Require(atUtc);
        AssetId = assetId;
        Reference = Text.Code(reference);
        Reason = Text.Required(reason, Text.NoteMaxLength);
        OpenedAtUtc = atUtc;
    }

    public Guid AssetId { get; private set; }
    public string Reference { get; private set; } = "";
    public string Reason { get; private set; } = "";
    public DateTimeOffset OpenedAtUtc { get; private set; }
    public RmaStatus Status { get; private set; }
    public string? Resolution { get; private set; }
    public DateTimeOffset? ResolvedAtUtc { get; private set; }

    public void Ship(long version)
    {
        RequireVersion(version);
        if (Status != RmaStatus.Open)
            Invalid();
        Status = RmaStatus.Shipped;
        Changed();
    }

    public void Resolve(string resolution, DateTimeOffset atUtc, long version)
    {
        RequireVersion(version);
        Utc.Require(atUtc);
        if (Status != RmaStatus.Shipped)
            Invalid();
        var text = Text.Required(resolution, Text.NoteMaxLength);
        Resolution = text;
        ResolvedAtUtc = atUtc;
        Status = RmaStatus.Resolved;
        Changed();
    }

    private static void Invalid() => throw new RuleViolation(ErrorCodes.RmaTransitionInvalid, "RMA transition is not allowed.", RuleKind.Conflict);
}
