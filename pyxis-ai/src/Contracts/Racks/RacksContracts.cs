namespace Pyxis.Contracts;

public sealed record RackDto(
    Guid Id,
    Guid ZoneId,
    string Code,
    string Name,
    int HeightU,
    decimal? WeightLimitKg,
    bool IsActive,
    long Version) : IResourceDto;

public sealed record RackInput(string Code, string Name, int HeightU, decimal? WeightLimitKg, long Version = 1);

public sealed record RackLayoutDto(
    RackDto Rack,
    CapacityDto Capacity,
    IReadOnlyList<URowDto> Rows,
    IReadOnlyList<PlacementDto> Placements,
    IReadOnlyList<ReservationDto> Reservations);

public sealed record URowDto(int U, string State, Guid? ReferenceId, string Label);

public sealed record ReservationDto(
    Guid Id,
    Guid RackId,
    int StartU,
    int HeightU,
    DateTimeOffset FromUtc,
    DateTimeOffset UntilUtc,
    string Status,
    string OwnerScope,
    Guid? TenantId) : IResourceDto;

public sealed record ReservationInput(
    int StartU,
    int HeightU,
    DateTimeOffset FromUtc,
    DateTimeOffset UntilUtc,
    string RequestKey);

public sealed record OwnReservationInput(
    Guid RackId,
    int StartU,
    int HeightU,
    DateTimeOffset FromUtc,
    DateTimeOffset UntilUtc,
    string RequestKey);

public sealed record PlacementDto(
    Guid Id,
    Guid RackId,
    Guid AssetId,
    int StartU,
    int HeightU,
    decimal? WeightKg,
    Guid? TenantId) : IResourceDto;

public sealed record PlacementInput(Guid AssetId, int StartU, Guid? ReservationId);

public sealed record FulfilInput(Guid AssetId);

public sealed record MoveInput(Guid TargetRackId, int TargetStartU);

public sealed record SuggestionDto(int StartU, int HeightU, decimal Score, string Reason);

public sealed record PlacementTargetDto(Guid Id, string RackCode, string SiteCode, string ZoneCode, string Label);
