namespace Pyxis.Contracts;

public sealed record RegionDto(Guid Id, string Code, string Name) : IResourceDto;

public sealed record SiteDto(
    Guid Id,
    string Code,
    string Name,
    string Address,
    Guid RegionId,
    string Status,
    string Criticality,
    long Version) : IResourceDto;

public sealed record SiteInput(string Code, string Name, string Address, Guid RegionId, long Version = 1);

public sealed record CriticalityInput(string Criticality, long Version);

public sealed record FacilityDto(Guid Id, Guid SiteId, string Code, string Name, bool IsActive) : IResourceDto;

public sealed record BuildingDto(Guid Id, Guid FacilityId, string Code, string Name, bool IsActive) : IResourceDto;

public sealed record ResponsibilityDto(Guid Id, Guid IdentityRef, string DisplayName, string Function) : IResourceDto;

public sealed record ResponsibleInput(Guid IdentityRef, string Function);

public sealed record ContinuityPlanDto(
    Guid Id,
    Guid SiteId,
    int Revision,
    string Summary,
    string RecoveryContacts,
    string Procedure,
    DateTimeOffset ReviewedAtUtc,
    Guid ActorId,
    string Status) : IResourceDto;

public sealed record ContinuityInput(string Summary, string RecoveryContacts, string Procedure, DateTimeOffset ReviewedAtUtc);
