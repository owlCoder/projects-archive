namespace Pyxis.Domain.Sites;

public sealed class Responsibility : Entity
{
    private Responsibility()
    {
    }

    public Responsibility(Guid siteId, Guid identityRef, string displayName, string responsibility)
    {
        SiteId = siteId;
        IdentityRef = identityRef;
        DisplayName = Text.Required(displayName);
        Function = Text.Required(responsibility);
    }

    public Guid SiteId { get; private set; }
    public Guid IdentityRef { get; private set; }
    public string DisplayName { get; private set; } = "";
    public string Function { get; private set; } = "";
}
