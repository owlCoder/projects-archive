using Pyxis.Contracts;
using Pyxis.Domain.Sites;
using Pyxis.Domain.Spaces;
using Pyxis.Domain.Racks;
namespace Pyxis.Application;

public static class Mapping
{
    public static SiteDto Dto(this Site x) => new(x.Id, x.Code, x.Name, x.Address, x.RegionId, x.Status.ToString(), x.Criticality.ToString(), x.Version);
    public static RegionDto Dto(this Region x) => new(x.Id, x.Code, x.Name);
    public static FacilityDto Dto(this Facility x) => new(x.Id, x.SiteId, x.Code, x.Name, x.IsActive);
    public static BuildingDto Dto(this Building x) => new(x.Id, x.FacilityId, x.Code, x.Name, x.IsActive);
    public static ContinuityPlanDto Dto(this ContinuityPlan x) => new(x.Id, x.SiteId, x.Revision, x.Summary, x.RecoveryContacts, x.Procedure, x.ReviewedAtUtc, x.ActorId, x.Status);
    public static ResponsibilityDto Dto(this Responsibility x) => new(x.Id, x.IdentityRef, x.DisplayName, x.Function);
    public static RoomDto Dto(this Room x) => new(x.Id, x.BuildingId, x.Code, x.Name, x.IsActive, x.Version);
    public static ZoneDto Dto(this Zone x) => new(x.Id, x.RoomId, x.Code, x.Name, x.Purpose.ToString(), x.IsActive, x.EnvironmentalClass, x.TemperatureMinC, x.TemperatureMaxC, x.HumidityMinPct, x.HumidityMaxPct, x.Aisle.ToString(), x.AccessClass.ToString(), x.RequiredPermission, x.AllowedRoles, x.Version);
    public static ExpansionDto Dto(this ExpansionPlan x) => new(x.Id, x.BuildingId, x.RoomCode, x.RoomName, x.ZoneCode, x.ZoneName, x.Purpose.ToString(), x.AreaM2, x.TargetUtc, x.Status.ToString(), x.AppliedRoomId);
    public static RackDto Dto(this Rack x) => new(x.Id, x.ZoneId, x.Code, x.Name, x.HeightU, x.WeightLimitKg, x.IsActive, x.Version);
    public static ReservationDto Dto(this RackReservation x) => new(x.Id, x.RackId, x.StartU, x.HeightU, x.FromUtc, x.UntilUtc, x.Status.ToString(), x.OwnerScope.ToString(), x.TenantId);
    public static PlacementDto Dto(this RackPlacement x) => new(x.Id, x.RackId, x.AssetId, x.StartU, x.HeightU, x.WeightKg, x.TenantId);
    public static Page<T> Page<T>(IEnumerable<T> source, int page, int size)
    {
        Flow.Require(page is >= 1 and <= 1000000 && size is >= 1 and <= 100, "PAGINATION_INVALID", "Page must be positive and pageSize 1–100.", ErrorKind.Validation);
        var rows = source.ToArray();
        return new(rows.Skip(checked((page - 1) * size)).Take(size).ToArray(), page, size, rows.Length);
    }
}
