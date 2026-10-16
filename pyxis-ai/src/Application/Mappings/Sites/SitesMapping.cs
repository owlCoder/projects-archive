using Pyxis.Contracts;
using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

public static class SitesMapping
{
    public static SiteDto Dto(this Site x) =>
        new(x.Id, x.Code, x.Name, x.Address, x.RegionId, x.Status.ToString(), x.Criticality.ToString(), x.Version);

    public static RegionDto Dto(this Region x) => new(x.Id, x.Code, x.Name);

    public static FacilityDto Dto(this Facility x) => new(x.Id, x.SiteId, x.Code, x.Name, x.IsActive);

    public static BuildingDto Dto(this Building x) => new(x.Id, x.FacilityId, x.Code, x.Name, x.IsActive);

    public static ResponsibilityDto Dto(this Responsibility x) => new(x.Id, x.IdentityRef, x.DisplayName, x.Function);

    public static ContinuityPlanDto Dto(this ContinuityPlan x) =>
        new(x.Id, x.SiteId, x.Revision, x.Summary, x.RecoveryContacts, x.Procedure, x.ReviewedAtUtc, x.ActorId, x.Status);
}
