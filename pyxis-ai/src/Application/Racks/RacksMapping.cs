using Pyxis.Contracts;
using Pyxis.Domain.Racks;

namespace Pyxis.Application.Racks;

public static class RacksMapping
{
    public static RackDto Dto(this Rack x) => new(x.Id, x.ZoneId, x.Code, x.Name, x.HeightU, x.WeightLimitKg, x.IsActive, x.Version);

    public static ReservationDto Dto(this RackReservation x) =>
        new(x.Id, x.RackId, x.StartU, x.HeightU, x.FromUtc, x.UntilUtc, x.Status.ToString(), x.OwnerScope.ToString(), x.TenantId);

    public static PlacementDto Dto(this RackPlacement x) => new(x.Id, x.RackId, x.AssetId, x.StartU, x.HeightU, x.WeightKg, x.TenantId);

    public static SuggestionDto Dto(this RankedPosition x) => new(x.StartU, x.HeightU, x.Score, x.Reason);

    public static string Label(this Rack rack, ZoneReadContract zone) => $"{zone.SiteCode} / {zone.ZoneCode} / {rack.Code}";
}
