namespace Pyxis.Domain.Sites;

public sealed class Building : Entity
{
    private Building()
    {
    }

    public Building(Guid facilityId, string code, string name)
    {
        FacilityId = facilityId;
        Code = Text.Code(code);
        Name = Text.Required(name);
    }

    public Guid FacilityId { get; private set; }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public bool IsActive { get; private set; } = true;
}
