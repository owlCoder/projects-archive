using Microsoft.EntityFrameworkCore;
using Pyxis.Application;
using Pyxis.Application.Racks;
using Pyxis.Application.Sites;
using Pyxis.Contracts;
using Pyxis.Database.Persistence;
using Pyxis.Infrastructure.Auth;

namespace Pyxis.Api.Development;

// Demo activity on top of the seed, executed through the real use cases so every policy and audit rule applies.
public static class DemoScenario
{
    private const string ReservationKey = "seed-future-demo";
    private const int DemoStartU = 11;
    private const int ReservedHeightU = 4;

    // An explicit, trusted development command; this principal never enters the HTTP pipeline.
    public static async Task Run(IServiceProvider services)
    {
        var accessor = services.GetRequiredService<IHttpContextAccessor>();
        var previous = accessor.HttpContext;
        accessor.HttpContext = new DefaultHttpContext
        {
            User = DevelopmentProfiles.All[DevelopmentProfiles.InfraAdmin].ToPrincipal("DevelopmentSeed"),
            TraceIdentifier = "development-demo"
        };
        try
        {
            await RunAsAdmin(services, services.GetRequiredService<PyxisDbContext>());
        }
        finally
        {
            accessor.HttpContext = previous;
        }
    }

    private static async Task RunAsAdmin(IServiceProvider services, PyxisDbContext db)
    {
        var siteId = DemoData.PrimarySiteId;
        if (!await db.ContinuityPlans.AnyAsync(x => x.SiteId == siteId))
        {
            var plan = new ContinuityInput(
                "Lokalni R1 demo", "Infra administrator · razvojni identitet",
                "Proveri sekundarnu lokaciju, evidentiraj incident i odobri oporavak.", DateTimeOffset.UtcNow.AddSeconds(-1));
            Require(await services.GetRequiredService<ContinuityPlansService>().Publish(siteId, null, plan, default));
        }
        if (!await db.Responsibles.AnyAsync(x => x.SiteId == siteId))
            Require(await services.GetRequiredService<SiteResponsibilitiesService>().Replace(siteId, [new(DemoIds.Admin, "Operations")], default));
        if (!await db.Placements.AnyAsync(x => x.AssetId == DemoData.TenantAssetId))
        {
            var install = new PlacementInput(DemoData.TenantAssetId, DemoStartU, null);
            Require(await services.GetRequiredService<PlacementsService>().Install(DemoIds.RackTwo, install, default));
        }
        if (!await db.Reservations.AnyAsync(x => x.RequestKey == ReservationKey && x.ActorId == DemoIds.Admin))
        {
            var from = new DateTimeOffset(DateTime.UtcNow.Date.AddDays(1), TimeSpan.Zero);
            var reservation = new ReservationInput(DemoStartU, ReservedHeightU, from, from.AddHours(2), ReservationKey);
            Require(await services.GetRequiredService<ReservationsService>().Reserve(DemoIds.RackOne, reservation, default));
        }
    }

    private static void Require<T>(Result<T> result)
    {
        if (!result.IsSuccess)
            throw new InvalidOperationException($"Demo seed rejected: {result.Error!.Code}");
    }
}
