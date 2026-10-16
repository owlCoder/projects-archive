namespace Pyxis.Domain.Spaces;

public sealed class Room : Entity
{
    private Room()
    {
    }

    public Room(Guid buildingId, string code, string name)
    {
        BuildingId = buildingId;
        Code = Text.Code(code);
        Name = Text.Required(name);
    }

    public Guid BuildingId { get; private set; }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public bool IsActive { get; private set; } = true;

    public void Update(string code, string name, long expectedVersion)
    {
        RequireVersion(expectedVersion);
        var nextCode = Text.Code(code);
        var nextName = Text.Required(name);
        Code = nextCode;
        Name = nextName;
        Changed();
    }

    public void SetActive(bool value, long expectedVersion)
    {
        RequireVersion(expectedVersion);
        IsActive = value;
        Changed();
    }
}
