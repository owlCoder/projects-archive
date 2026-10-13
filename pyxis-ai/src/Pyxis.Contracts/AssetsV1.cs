namespace Pyxis.Contracts;

public sealed record AssetInput(string Code, string Name, string Type, string? SerialNumber, int HeightU, decimal? WeightKg, string[] AllowedPurposes);
public sealed record AssetDto(Guid Id, string Code, string Name, string Type, string? SerialNumber, int HeightU, decimal? WeightKg, string[] AllowedPurposes, string Status, DateTimeOffset ReceivedAtUtc, long Version) : IResourceDto;
public sealed record PhysicalAssetLocation(Guid PlacementId, Guid RackId, Guid ZoneId, int StartU, int HeightU, bool IsOperational, string ZonePurpose, string Label);
public sealed record AssetDetailDto(AssetDto Asset, PhysicalAssetLocation? Location);
public sealed record AssetStatusInput(string Status, long Version);
public sealed record AssetInstallInput(Guid RackId, int StartU, Guid? ReservationId);
public sealed record AssetReasonInput(string Reason, long Version);
public sealed record AssetImportInput(AssetInput[] Rows);
public sealed record AssetImportDto(Guid Id, int ImportedCount, IReadOnlyList<AssetDto> Assets) : IResourceDto;
public sealed record ComponentInput(string Slot, string Name, string Type, string? SerialNumber, int Quantity);
public sealed record ComponentDto(Guid Id, Guid AssetId, string Slot, string Name, string Type, string? SerialNumber, int Quantity) : IResourceDto;
public sealed record AssetChangeDto(Guid Id, string Action, string Before, string After, string Detail, Guid ActorId, DateTimeOffset AtUtc, string CorrelationId);
public sealed record RmaInput(string Reference, string Reason, long Version);
public sealed record RmaResolutionInput(string Resolution, long Version);
public sealed record RmaDto(Guid Id, Guid AssetId, string Reference, string Reason, string Status, DateTimeOffset OpenedAtUtc, string? Resolution, DateTimeOffset? ResolvedAtUtc, long Version) : IResourceDto;

public sealed record PlacementTargetDto(Guid Id, string RackCode, string SiteCode, string ZoneCode, string Label);

public sealed record AssetUpdateInput(AssetInput Asset, long Version);
