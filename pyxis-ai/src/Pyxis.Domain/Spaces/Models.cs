namespace Pyxis.Domain.Spaces;

public enum Purpose
{
    IT, Network, Storage, Utilities, Mixed
}
public enum Aisle
{
    None, Hot, Cold
}
public enum AccessClass
{
    Open, Controlled, Critical
}
public enum ExpansionStatus
{
    Draft, Approved, Applied
}
public sealed record EnvironmentLimits
{
    public EnvironmentLimits(decimal? temperatureMinC, decimal? temperatureMaxC, decimal? humidityMinPct, decimal? humidityMaxPct)
    {
        ValidatePair(temperatureMinC, temperatureMaxC, -40, 85);
        ValidatePair(humidityMinPct, humidityMaxPct, 0, 100);
        TemperatureMinC = temperatureMinC;
        TemperatureMaxC = temperatureMaxC;
        HumidityMinPct = humidityMinPct;
        HumidityMaxPct = humidityMaxPct;
    }
    public decimal? TemperatureMinC
    {
        get;
    }
    public decimal? TemperatureMaxC
    {
        get;
    }
    public decimal? HumidityMinPct
    {
        get;
    }
    public decimal? HumidityMaxPct
    {
        get;
    }
    private static void ValidatePair(decimal? min, decimal? max, decimal lower, decimal upper)
    {
        if (min.HasValue != max.HasValue || min < lower || max > upper || min > max)
            throw new RuleViolation("ZONE_ENVIRONMENT_INVALID", "Define both limits within the supported range, with minimum ≤ maximum.");
    }
}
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
    public Guid BuildingId
    {
        get; private set;
    }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public bool IsActive { get; private set; } = true;
    public void Update(string code, string name, long expectedVersion)
    {
        Text.Version(Version, expectedVersion);
        var nextCode = Text.Code(code);
        var nextName = Text.Required(name);
        Code = nextCode;
        Name = nextName;
        Changed();
    }
    public void SetActive(bool value, long expectedVersion)
    {
        Text.Version(Version, expectedVersion);
        IsActive = value;
        Changed();
    }
}
public sealed class Zone : Entity
{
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
    public Guid RoomId
    {
        get; private set;
    }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public bool IsActive { get; private set; } = true;
    public Purpose Purpose
    {
        get; private set;
    }
    public string EnvironmentalClass { get; private set; } = "Standard";
    public decimal? TemperatureMinC
    {
        get; private set;
    }
    public decimal? TemperatureMaxC
    {
        get; private set;
    }
    public decimal? HumidityMinPct
    {
        get; private set;
    }
    public decimal? HumidityMaxPct
    {
        get; private set;
    }
    public Aisle Aisle
    {
        get; private set;
    }
    public AccessClass AccessClass
    {
        get; private set;
    }
    public string RequiredPermission { get; private set; } = "zone:restricted:manage";
    public string AllowedRoles { get; private set; } = "";
    public void Update(string name, Purpose purpose, string environmentalClass, EnvironmentLimits limits, long version)
    {
        Text.Version(Version, version);
        var nextName = Text.Required(name);
        var nextClass = Text.Required(environmentalClass, 80);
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
        Text.Version(Version, version);
        IsActive = active;
        Changed();
    }
    public void SetAisle(Aisle value, long version)
    {
        Text.Version(Version, version);
        Aisle = value;
        Changed();
    }
    public void SetAccess(AccessClass value, string allowedRoles, long version)
    {
        Text.Version(Version, version);
        AccessClass = value;
        AllowedRoles = allowedRoles;
        Changed();
    }
}
public sealed class ExpansionPlan : Entity
{
    private ExpansionPlan()
    {
    }
    public ExpansionPlan(Guid buildingId, string roomCode, string roomName, string zoneCode, string zoneName, Purpose purpose, decimal areaM2, DateTimeOffset targetUtc)
    {
        Text.Utc(targetUtc);
        if (areaM2 <= 0 || areaM2 > 100000)
            throw new RuleViolation("EXPANSION_INVALID", "Area must be positive and at most 100000 m².");
        BuildingId = buildingId;
        RoomCode = Text.Code(roomCode);
        RoomName = Text.Required(roomName);
        ZoneCode = Text.Code(zoneCode);
        ZoneName = Text.Required(zoneName);
        Purpose = purpose;
        AreaM2 = areaM2;
        TargetUtc = targetUtc;
    }
    public Guid BuildingId
    {
        get; private set;
    }
    public string RoomCode { get; private set; } = "";
    public string RoomName { get; private set; } = "";
    public string ZoneCode { get; private set; } = "";
    public string ZoneName { get; private set; } = "";
    public Purpose Purpose
    {
        get; private set;
    }
    public decimal AreaM2
    {
        get; private set;
    }
    public DateTimeOffset TargetUtc
    {
        get; private set;
    }
    public ExpansionStatus Status
    {
        get; private set;
    }
    public Guid? AppliedRoomId
    {
        get; private set;
    }
    public void Approve()
    {
        if (Status == ExpansionStatus.Applied)
            throw new RuleViolation("EXPANSION_STATE_INVALID", "Applied plans are immutable.", RuleKind.Conflict);
        Status = ExpansionStatus.Approved;
        Changed();
    }
    public void Apply(Guid roomId)
    {
        if (Status != ExpansionStatus.Approved)
            throw new RuleViolation("EXPANSION_NOT_APPROVED", "Approve before applying.", RuleKind.Conflict);
        AppliedRoomId = roomId;
        Status = ExpansionStatus.Applied;
        Changed();
    }
}
