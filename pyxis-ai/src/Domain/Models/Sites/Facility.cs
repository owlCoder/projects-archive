namespace Pyxis.Domain.Sites;

public sealed class Facility : Entity
{
    private Facility()
    {
    }

    public Facility(Guid siteId, string code, string name)
    {
        SiteId = siteId;
        Code = Text.Code(code);
        Name = Text.Required(name);
    }

    public Guid SiteId { get; private set; }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public bool IsActive { get; private set; } = true;
}
