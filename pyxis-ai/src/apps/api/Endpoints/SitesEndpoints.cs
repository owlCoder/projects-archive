using Pyxis.Api.Http;
using Pyxis.Application.Sites;
using Pyxis.Contracts;
using Pyxis.Domain.Sites;

namespace Pyxis.Api.Endpoints;

public static class SitesEndpoints
{
    public static void MapSites(this RouteGroupBuilder api)
    {
        api.MapGet("/regions", async (RegionsService regions, CancellationToken ct) =>
            (await regions.List(ct)).Http()).Produces<IReadOnlyList<RegionDto>>();
        api.MapPost("/regions", async (RegionsService regions, NamedInput input, CancellationToken ct) =>
            (await regions.Create(input, ct)).Http()).Produces<RegionDto>();
        api.MapDelete("/regions/{id:guid}", async (RegionsService regions, Guid id, CancellationToken ct) =>
            (await regions.Delete(id, ct)).Http()).Produces<bool>();

        api.MapGet("/sites", async (SitesService sites, string? regionCode, string? status, int? page, int? pageSize, CancellationToken ct) =>
            (await sites.List(regionCode, status, page ?? PageDefaults.FirstPage, pageSize ?? PageDefaults.PageSize, ct)).Http())
            .Produces<Page<SiteDto>>();
        api.MapPost("/sites", async (SitesService sites, SiteInput input, CancellationToken ct) =>
            (await sites.Create(input, ct)).Http()).Produces<SiteDto>();
        api.MapGet("/sites/{id:guid}", async (SitesService sites, Guid id, CancellationToken ct) =>
            (await sites.Get(id, ct)).Http()).Produces<SiteDto>();
        api.MapPut("/sites/{id:guid}", async (SitesService sites, Guid id, SiteInput input, CancellationToken ct) =>
            (await sites.Update(id, input, ct)).Http()).Produces<SiteDto>();
        api.MapDelete("/sites/{id:guid}", async (SitesService sites, Guid id, CancellationToken ct) =>
            (await sites.Delete(id, ct)).Http()).Produces<bool>();
        api.MapGet("/sites/{id:guid}/capacity", async (SitesService sites, Guid id, CancellationToken ct) =>
            (await sites.Capacity(id, ct)).Http()).Produces<CapacityDto>();
        api.MapPut("/sites/{id:guid}/criticality", async (SitesService sites, Guid id, CriticalityInput input, CancellationToken ct) =>
            (await sites.SetCriticality(id, input, ct)).Http()).Produces<SiteDto>();
        api.MapPost("/sites/{id:guid}/activate", async (SitesService sites, Guid id, VersionInput input, CancellationToken ct) =>
            (await sites.ChangeStatus(id, SiteStatus.Active, input.Version, ct)).Http()).Produces<SiteDto>();
        api.MapPost("/sites/{id:guid}/close", async (SitesService sites, Guid id, VersionInput input, CancellationToken ct) =>
            (await sites.ChangeStatus(id, SiteStatus.TemporarilyClosed, input.Version, ct)).Http()).Produces<SiteDto>();
        api.MapPost("/sites/{id:guid}/deactivate", async (SitesService sites, Guid id, VersionInput input, CancellationToken ct) =>
            (await sites.ChangeStatus(id, SiteStatus.Deactivated, input.Version, ct)).Http()).Produces<SiteDto>();

        api.MapGet("/sites/{id:guid}/facilities", async (SiteStructureService structure, Guid id, CancellationToken ct) =>
            (await structure.Facilities(id, ct)).Http()).Produces<IReadOnlyList<FacilityDto>>();
        api.MapPost("/sites/{id:guid}/facilities", async (SiteStructureService structure, Guid id, NamedInput input, CancellationToken ct) =>
            (await structure.AddFacility(id, input, ct)).Http()).Produces<FacilityDto>();
        api.MapGet("/facilities/{id:guid}", async (SiteStructureService structure, Guid id, CancellationToken ct) =>
            (await structure.GetFacility(id, ct)).Http()).Produces<FacilityDto>();
        api.MapGet("/facilities/{id:guid}/buildings", async (SiteStructureService structure, Guid id, CancellationToken ct) =>
            (await structure.Buildings(id, ct)).Http()).Produces<IReadOnlyList<BuildingDto>>();
        api.MapPost("/facilities/{id:guid}/buildings", async (SiteStructureService structure, Guid id, NamedInput input, CancellationToken ct) =>
            (await structure.AddBuilding(id, input, ct)).Http()).Produces<BuildingDto>();
        api.MapGet("/buildings/{id:guid}", async (SiteStructureService structure, Guid id, CancellationToken ct) =>
            (await structure.GetBuilding(id, ct)).Http()).Produces<BuildingDto>();

        api.MapGet("/sites/{id:guid}/responsibles", async (SiteResponsibilitiesService responsibles, Guid id, CancellationToken ct) =>
            (await responsibles.List(id, ct)).Http()).Produces<IReadOnlyList<ResponsibilityDto>>();
        api.MapPut("/sites/{id:guid}/responsibles", async (SiteResponsibilitiesService responsibles, Guid id, ResponsibleInput[] input, CancellationToken ct) =>
            (await responsibles.Replace(id, input, ct)).Http()).Produces<IReadOnlyList<ResponsibilityDto>>();

        api.MapGet("/sites/{id:guid}/continuity-plans", async (ContinuityPlansService plans, Guid id, CancellationToken ct) =>
            (await plans.List(id, ct)).Http()).Produces<IReadOnlyList<ContinuityPlanDto>>();
        api.MapPost("/sites/{id:guid}/continuity-plans", async (ContinuityPlansService plans, Guid id, ContinuityInput input, CancellationToken ct) =>
            (await plans.Publish(id, null, input, ct)).Http()).Produces<ContinuityPlanDto>();
        api.MapPut("/sites/{id:guid}/continuity-plans/{planId:guid}", async (ContinuityPlansService plans, Guid id, Guid planId, ContinuityInput input, CancellationToken ct) =>
            (await plans.Publish(id, planId, input, ct)).Http()).Produces<ContinuityPlanDto>();
    }
}
