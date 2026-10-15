namespace Pyxis.Contracts;

public sealed record RoomDto(Guid Id, Guid BuildingId, string Code, string Name, bool IsActive, long Version) : IResourceDto;

public sealed record RoomInput(string Code, string Name, long Version = 1);

public sealed record ZoneDto(
    Guid Id,
    Guid RoomId,
    string Code,
    string Name,
    string Purpose,
    bool IsActive,
    string EnvironmentalClass,
    decimal? TemperatureMinC,
    decimal? TemperatureMaxC,
    decimal? HumidityMinPct,
    decimal? HumidityMaxPct,
    string Aisle,
    string AccessClass,
    string RequiredPermission,
    string AllowedRoles,
    long Version) : IResourceDto;

public sealed record ZoneCreateInput(string Code, string Name, string Purpose);

public sealed record ZoneInput(
    string Name,
    string Purpose,
    string EnvironmentalClass,
    decimal? TemperatureMinC,
    decimal? TemperatureMaxC,
    decimal? HumidityMinPct,
    decimal? HumidityMaxPct,
    long Version);

public sealed record AisleInput(string Aisle, long Version);

public sealed record AccessInput(string AccessClass, string AllowedRoles, long Version);

public sealed record ZoneInventoryDto(
    IReadOnlyList<RackDto> Racks,
    IReadOnlyList<PlacementDto> Placements,
    IReadOnlyList<AssetPlacementContract> Assets,
    string DataCompleteness,
    int PageNumber = 1,
    int PageSize = 50,
    int? TotalRacks = null);

public sealed record ExpansionDto(
    Guid Id,
    Guid BuildingId,
    string RoomCode,
    string RoomName,
    string ZoneCode,
    string ZoneName,
    string Purpose,
    decimal AreaM2,
    DateTimeOffset TargetUtc,
    string Status,
    Guid? AppliedRoomId) : IResourceDto;

public sealed record ExpansionInput(
    string RoomCode,
    string RoomName,
    string ZoneCode,
    string ZoneName,
    string Purpose,
    decimal AreaM2,
    DateTimeOffset TargetUtc);
