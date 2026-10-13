namespace Pyxis.Contracts;

public sealed record Page<T>(IReadOnlyList<T> Items, int PageNumber, int PageSize, int Total);
public sealed record RegionDto(Guid Id, string Code, string Name) : IResourceDto;
public sealed record SiteDto(Guid Id, string Code, string Name, string Address, Guid RegionId, string Status, string Criticality, long Version) : IResourceDto;
public sealed record FacilityDto(Guid Id, Guid SiteId, string Code, string Name, bool IsActive) : IResourceDto;
public sealed record BuildingDto(Guid Id, Guid FacilityId, string Code, string Name, bool IsActive) : IResourceDto;
public sealed record ResponsibilityDto(Guid Id, Guid IdentityRef, string DisplayName, string Function) : IResourceDto;
public sealed record ContinuityPlanDto(Guid Id, Guid SiteId, int Revision, string Summary, string RecoveryContacts, string Procedure, DateTimeOffset ReviewedAtUtc, Guid ActorId, string Status) : IResourceDto;
public sealed record RoomDto(Guid Id, Guid BuildingId, string Code, string Name, bool IsActive, long Version) : IResourceDto;
public sealed record ZoneDto(Guid Id, Guid RoomId, string Code, string Name, string Purpose, bool IsActive, string EnvironmentalClass, decimal? TemperatureMinC, decimal? TemperatureMaxC, decimal? HumidityMinPct, decimal? HumidityMaxPct, string Aisle, string AccessClass, string RequiredPermission, string AllowedRoles, long Version) : IResourceDto;
public sealed record ExpansionDto(Guid Id, Guid BuildingId, string RoomCode, string RoomName, string ZoneCode, string ZoneName, string Purpose, decimal AreaM2, DateTimeOffset TargetUtc, string Status, Guid? AppliedRoomId) : IResourceDto;
public sealed record RackDto(Guid Id, Guid ZoneId, string Code, string Name, int HeightU, decimal? WeightLimitKg, bool IsActive, long Version) : IResourceDto;
public sealed record ReservationDto(Guid Id, Guid RackId, int StartU, int HeightU, DateTimeOffset FromUtc, DateTimeOffset UntilUtc, string Status, string OwnerScope, Guid? TenantId) : IResourceDto;
public sealed record PlacementDto(Guid Id, Guid RackId, Guid AssetId, int StartU, int HeightU, decimal? WeightKg, Guid? TenantId) : IResourceDto;
public sealed record CapacityDto(int? TotalRackU, int? OccupiedU, int? ReservedU, int? AvailableU, int? RackCount, DateTimeOffset AsOfUtc, string DataCompleteness, int? BlockedU = null);
public sealed record URowDto(int U, string State, Guid? ReferenceId, string Label);
public sealed record RackLayoutDto(RackDto Rack, CapacityDto Capacity, IReadOnlyList<URowDto> Rows, IReadOnlyList<PlacementDto> Placements, IReadOnlyList<ReservationDto> Reservations);
public sealed record SuggestionDto(int StartU, int HeightU, decimal Score, string Reason);
public sealed record AssetPlacementContract(Guid AssetId, string Name, int HeightU, decimal? WeightKg, IReadOnlyList<string> AllowedZonePurposes, string LifecycleStatus, Guid? OwnerTenantId, bool CanInstallNew = true);
public sealed record ZoneInventoryDto(IReadOnlyList<RackDto> Racks, IReadOnlyList<PlacementDto> Placements, IReadOnlyList<AssetPlacementContract> Assets, string DataCompleteness, int PageNumber = 1, int PageSize = 50, int? TotalRacks = null);
public sealed record SiteReadContract(Guid SiteId, Guid BuildingId, string Status, bool IsPlacementAllowed, string SiteCode = "", string SiteName = "");
public sealed record ZoneReadContract(Guid ZoneId, Guid RoomId, Guid SiteId, string Purpose, bool IsPlacementAllowed, string ErrorCode, string AccessClass, string RequiredPermission, string AllowedRoles, string SiteCode = "", string ZoneCode = "", string ZoneName = "");
public sealed record IdentityRefDto(Guid Id, string DisplayName, bool IsActive) : IResourceDto;
public sealed record SiteInput(string Code, string Name, string Address, Guid RegionId, long Version = 1);
public sealed record NamedInput(string Code, string Name);
public sealed record VersionInput(long Version);
public sealed record CriticalityInput(string Criticality, long Version);
public sealed record ResponsibleInput(Guid IdentityRef, string Function);
public sealed record ContinuityInput(string Summary, string RecoveryContacts, string Procedure, DateTimeOffset ReviewedAtUtc);
public sealed record RoomInput(string Code, string Name, long Version = 1);
public sealed record ZoneCreateInput(string Code, string Name, string Purpose);
public sealed record ZoneInput(string Name, string Purpose, string EnvironmentalClass, decimal? TemperatureMinC, decimal? TemperatureMaxC, decimal? HumidityMinPct, decimal? HumidityMaxPct, long Version);
public sealed record AisleInput(string Aisle, long Version);
public sealed record AccessInput(string AccessClass, string AllowedRoles, long Version);
public sealed record ExpansionInput(string RoomCode, string RoomName, string ZoneCode, string ZoneName, string Purpose, decimal AreaM2, DateTimeOffset TargetUtc);
public sealed record RackInput(string Code, string Name, int HeightU, decimal? WeightLimitKg, long Version = 1);
public sealed record ReservationInput(int StartU, int HeightU, DateTimeOffset FromUtc, DateTimeOffset UntilUtc, string RequestKey);
public sealed record OwnReservationInput(Guid RackId, int StartU, int HeightU, DateTimeOffset FromUtc, DateTimeOffset UntilUtc, string RequestKey);
public sealed record PlacementInput(Guid AssetId, int StartU, Guid? ReservationId);
public sealed record FulfilInput(Guid AssetId);
public sealed record MoveInput(Guid TargetRackId, int TargetStartU);

public interface IResourceDto
{
    Guid Id
    {
        get;
    }
}
