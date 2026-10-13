using Pyxis.Contracts;
using Pyxis.Domain.Spaces;

namespace Pyxis.Application.Spaces;

public static class SpacesMapping
{
    public static RoomDto Dto(this Room x) => new(x.Id, x.BuildingId, x.Code, x.Name, x.IsActive, x.Version);

    public static ZoneDto Dto(this Zone x) =>
        new(x.Id, x.RoomId, x.Code, x.Name, x.Purpose.ToString(), x.IsActive, x.EnvironmentalClass,
            x.TemperatureMinC, x.TemperatureMaxC, x.HumidityMinPct, x.HumidityMaxPct,
            x.Aisle.ToString(), x.AccessClass.ToString(), x.RequiredPermission, x.AllowedRoles, x.Version);

    public static ExpansionDto Dto(this ExpansionPlan x) =>
        new(x.Id, x.BuildingId, x.RoomCode, x.RoomName, x.ZoneCode, x.ZoneName, x.Purpose.ToString(),
            x.AreaM2, x.TargetUtc, x.Status.ToString(), x.AppliedRoomId);
}
