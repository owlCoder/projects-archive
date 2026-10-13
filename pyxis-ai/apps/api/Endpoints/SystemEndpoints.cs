using Pyxis.Application;
using Pyxis.Contracts;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Security;
using Pyxis.Infrastructure.Auth;

namespace Pyxis.Api.Endpoints;

public static class SystemEndpoints
{
    public static void MapSystem(this WebApplication app, bool isDevelopmentAuth)
    {
        app.MapGet("/api/health", async (PyxisDbContext db, CancellationToken ct) =>
            await db.Database.CanConnectAsync(ct)
                ? Results.Ok(new { service = "pyxis", status = "operational", db = "ok" })
                : Results.Problem(statusCode: StatusCodes.Status503ServiceUnavailable)).AllowAnonymous();

        app.MapGet("/api/me", (IActorContext actors) =>
        {
            var actor = actors.Current;
            return new ActorDto(actor.Id, actor.TenantId, actor.Permissions, actor.Roles, isDevelopmentAuth);
        }).RequireAuthorization();

        if (app.Environment.IsDevelopment())
            app.MapOpenApi().AllowAnonymous();
    }

    // Lists the selectable development identities for the "responsible person" picker; absent outside development auth.
    public static void MapDevelopment(this RouteGroupBuilder api) =>
        api.MapGet("/demo/identities", (IActorContext actors) =>
        {
            actors.Current.Require(Permissions.InfrastructureManage);
            return DevelopmentIdentityLookup.All;
        });
}
