namespace Pyxis.Domain.Sites;

public sealed class Region : Entity
{
    private Region()
    {
    }

    public Region(string code, string name)
    {
        Code = Text.Code(code);
        Name = Text.Required(name);
    }

    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
}
