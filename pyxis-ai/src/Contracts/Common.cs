namespace Pyxis.Contracts;

public sealed record Page<T>(IReadOnlyList<T> Items, int PageNumber, int PageSize, int Total);

public interface IResourceDto
{
    Guid Id { get; }
}

public sealed record NamedInput(string Code, string Name);

public sealed record VersionInput(long Version);

public sealed record CapacityDto(
    int? TotalRackU,
    int? OccupiedU,
    int? ReservedU,
    int? AvailableU,
    int? RackCount,
    DateTimeOffset AsOfUtc,
    string DataCompleteness,
    int? BlockedU = null);
