using Pyxis.Api.Composition;
using Pyxis.Api.Development;
using Pyxis.Api.Endpoints;
using Pyxis.Api.Http;

var builder = WebApplication.CreateBuilder(args);
var settings = AppSettings.From(builder.Configuration, builder.Environment);
builder.Services
    .AddPyxisAuthentication(settings)
    .AddPersistence(settings)
    .AddUseCases()
    .AddIntegrations(settings);
builder.AddHttpPolicies();

var app = builder.Build();
app.UseFaultHandling();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapSystem(settings.UseDevelopmentAuth);
var api = app.MapGroup("/api/v1").RequireAuthorization().RequireRateLimiting(HttpSetup.RateLimitPolicy).ProducesBusinessProblems();
api.MapSites();
api.MapSpaces();
api.MapRacks();
api.MapAssets();
if (settings.UseDevelopmentAuth)
    api.MapDevelopment();

if (StartupCommands.IsRequested(args))
{
    await StartupCommands.Run(app, args, settings.UseDevelopmentAuth);
    return;
}

app.Run();

public partial class Program;
