namespace Pyxis.Domain.Sites;

public sealed class ContinuityPlan : Entity
{
    private const string PublishedStatus = "Published";

    private ContinuityPlan()
    {
    }

    public ContinuityPlan(Guid siteId, int revision, string summary, string contacts, string procedure, DateTimeOffset reviewedAtUtc, Guid actorId)
    {
        Utc.Require(reviewedAtUtc);
        SiteId = siteId;
        Revision = revision;
        Summary = Text.Required(summary, Text.NoteMaxLength);
        RecoveryContacts = Text.Required(contacts, Text.NoteMaxLength);
        Procedure = Text.Required(procedure, Text.DocumentMaxLength);
        ReviewedAtUtc = reviewedAtUtc;
        ActorId = actorId;
    }

    public Guid SiteId { get; private set; }
    public int Revision { get; private set; }
    public string Summary { get; private set; } = "";
    public string RecoveryContacts { get; private set; } = "";
    public string Procedure { get; private set; } = "";
    public DateTimeOffset ReviewedAtUtc { get; private set; }
    public Guid ActorId { get; private set; }
    public string Status { get; private set; } = PublishedStatus;
}
