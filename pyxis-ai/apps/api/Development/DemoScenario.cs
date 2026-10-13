using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Pyxis.Application.Racks;
using Pyxis.Application.Sites;
using Pyxis.Database.Persistence;
using Pyxis.Infrastructure.Auth;
namespace Pyxis.Api.Development;

public static class DemoScenario
{
    // An explicit, trusted development seed command; these claims never enter the HTTP pipeline.
    public static async Task Run(IServiceProvider services)
    {
        var db = services.GetRequiredService<PyxisDbContext>();
        var accessor = services.GetRequiredService<IHttpContextAccessor>();
        var previous = accessor.HttpContext;
        var profile = DevelopmentProfiles.All["infra-admin"];
        var claims = new List<Claim> { new("sub", profile.Id.ToString()), new("role", profile.Role) };
        claims.AddRange(profile.Permissions.Select(p => new Claim("permission", p)));
        accessor.HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "DevelopmentSeed")), TraceIdentifier = "development-demo" };
        try
        {
            var sites = services.GetRequiredService<SitesService>();
            var racks = services.GetRequiredService<RacksService>();
            var siteId = Guid.Parse("10000000-0000-0000-0000-000000000001");
            if (!await db.ContinuityPlans.AnyAsync(x => x.SiteId == siteId))
                Require(await sites.PublishPlan(siteId, null, new("Lokalni R1 demo", "Infra administrator · razvojni identitet", "Proveri sekundarnu lokaciju, evidentiraj incident i odobri oporavak.", DateTimeOffset.UtcNow.AddSeconds(-1)), default));
            if (!await db.Responsibles.AnyAsync(x => x.SiteId == siteId))
                Require(await sites.SetResponsibles(siteId, [new(DemoIds.Admin, "Operations")], default));
            var assetId = Guid.Parse("a0000000-0000-0000-0000-000000000001");
            if (!await db.Placements.AnyAsync(x => x.AssetId == assetId))
                Require(await racks.Install(DemoIds.RackTwo, new(assetId, 11, null), default));
            if (!await db.Reservations.AnyAsync(x => x.RequestKey == "seed-future-demo" && x.ActorId == DemoIds.Admin))
            {
                var from = new DateTimeOffset(DateTime.UtcNow.Date.AddDays(1), TimeSpan.Zero);
                Require(await racks.Reserve(DemoIds.RackOne, new(11, 4, from, from.AddHours(2), "seed-future-demo"), default));
            }
        }
        finally { accessor.HttpContext = previous; }
    }
    private static void Require<T>(Pyxis.Application.Result<T> result)
    {
        if (!result.IsSuccess)
            throw new InvalidOperationException($"Demo seed rejected: {result.Error!.Code}");
    }
}
