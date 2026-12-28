namespace Pyxis.Contracts;

// Read-only snapshots that one module publishes for another; they are not persisted and carry no behaviour.

public sealed record SiteReadContract(
    Guid SiteId,
    Guid BuildingId,
    string Status,
    bool IsPlacementAllowed,
    string SiteCode = "",
    string SiteName = "");

public sealed record ZoneReadContract(
    Guid ZoneId,
    Guid RoomId,
    Guid SiteId,
    string Purpose,
    bool IsPlacementAllowed,
    string ErrorCode,
    string AccessClass,
    string RequiredPermission,
    string AllowedRoles,
    string SiteCode = "",
    string ZoneCode = "",
    string ZoneName = "");

public sealed record AssetPlacementContract(
    Guid AssetId,
    string Name,
    int HeightU,
    decimal? WeightKg,
    IReadOnlyList<string> AllowedZonePurposes,
    string LifecycleStatus,
    Guid? OwnerTenantId,
    bool CanInstallNew = true);

public sealed record PhysicalAssetLocation(
    Guid PlacementId,
    Guid RackId,
    Guid ZoneId,
    int StartU,
    int HeightU,
    bool IsOperational,
    string ZonePurpose,
    string Label);

public sealed record IdentityRefDto(Guid Id, string DisplayName, bool IsActive) : IResourceDto;

// The caller as the API sees it; the web client uses it to hide actions the server would refuse anyway.
public sealed record ActorDto(Guid Id, Guid? TenantId, IReadOnlySet<string> Permissions, IReadOnlySet<string> Roles, bool Development);
