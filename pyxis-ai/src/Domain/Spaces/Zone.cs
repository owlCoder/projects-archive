using Pyxis.Domain.Security;

namespace Pyxis.Domain.Spaces;

public sealed class Zone : Entity
{
    public const string DefaultEnvironmentalClass = "Standard";
    private const int EnvironmentalClassMaxLength = 80;

    private Zone()
    {
    }

    public Zone(Guid roomId, string code, string name, Purpose purpose)
    {
        RoomId = roomId;
        Code = Text.Code(code);
        Name = Text.Required(name);
        Purpose = purpose;
    }

    public Guid RoomId { get; private set; }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public bool IsActive { get; private set; } = true;
    public Purpose Purpose { get; private set; }
    public string EnvironmentalClass { get; private set; } = DefaultEnvironmentalClass;
    public decimal? TemperatureMinC { get; private set; }
    public decimal? TemperatureMaxC { get; private set; }
    public decimal? HumidityMinPct { get; private set; }
    public decimal? HumidityMaxPct { get; private set; }
    public Aisle Aisle { get; private set; }
    public AccessClass AccessClass { get; private set; }
    public string RequiredPermission { get; private set; } = Permissions.ZoneRestrictedManage;
    public string AllowedRoles { get; private set; } = "";

    public void Update(string name, Purpose purpose, string environmentalClass, EnvironmentLimits limits, long version)
    {
        RequireVersion(version);
        var nextName = Text.Required(name);
        var nextClass = Text.Required(environmentalClass, EnvironmentalClassMaxLength);
        Name = nextName;
        Purpose = purpose;
        EnvironmentalClass = nextClass;
        TemperatureMinC = limits.TemperatureMinC;
        TemperatureMaxC = limits.TemperatureMaxC;
        HumidityMinPct = limits.HumidityMinPct;
        HumidityMaxPct = limits.HumidityMaxPct;
        Changed();
    }

    public void SetActive(bool active, long version)
    {
        RequireVersion(version);
        IsActive = active;
        Changed();
    }

    public void SetAisle(Aisle value, long version)
    {
        RequireVersion(version);
        Aisle = value;
        Changed();
    }

    public void SetAccess(ZoneAccessPolicy policy, long version)
    {
        RequireVersion(version);
        AccessClass = policy.AccessClass;
        AllowedRoles = policy.AllowedRoles;
        Changed();
    }
}
