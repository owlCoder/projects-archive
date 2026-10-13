using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Pyxis.Application;
using Pyxis.Application.Assets;
using Pyxis.Database.Assets;
using Pyxis.Application.Sites;
using Pyxis.Application.Spaces;
using Pyxis.Application.Racks;
using Pyxis.Database.Persistence;
using Pyxis.Database.Sites;
using Pyxis.Database.Spaces;
using Pyxis.Database.Racks;
using Pyxis.Infrastructure.Auth;
using Pyxis.Infrastructure.Audit;
using Pyxis.Infrastructure.ExternalAssets;
using Pyxis.Api.Endpoints;
using Pyxis.Api.Development;

var builder = WebApplication.CreateBuilder(args);
var devAuth = builder.Environment.IsDevelopment() && builder.Configuration.GetValue<bool>("Auth:EnableDevelopment");
if (!devAuth)
{
    var authority = builder.Configuration["Auth:Authority"];
    var audience = builder.Configuration["Auth:Audience"];
    if (!Uri.TryCreate(authority, UriKind.Absolute, out var url) || url.Scheme != "https" || string.IsNullOrWhiteSpace(audience))
        throw new InvalidOperationException("Production authentication requires HTTPS Auth:Authority and Auth:Audience; development auth is disabled.");
    builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
    {
        options.Authority = authority;
        options.Audience = audience;
        options.RequireHttpsMetadata = true;
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters { ValidateIssuer = true, ValidateAudience = true, ValidateIssuerSigningKey = true, ValidateLifetime = true, RequireSignedTokens = true, RequireExpirationTime = true, ClockSkew = TimeSpan.FromSeconds(30), NameClaimType = "name", RoleClaimType = "role" };
    });
}
else
{
    builder.Services.AddAuthentication("Development").AddScheme<AuthenticationSchemeOptions, DevelopmentAuthHandler>("Development", _ => { });
}
builder.Services.AddAuthorizationBuilder().SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<IActorContext, HttpActorContext>();
builder.Services.AddSingleton(TimeProvider.System);
var connection = builder.Configuration.GetConnectionString("Pyxis") ?? throw new InvalidOperationException("ConnectionStrings:Pyxis is required.");
builder.Services.AddDbContext<PyxisDbContext>(options => options.UseNpgsql(connection));
builder.Services.AddScoped<IAssetsRepository, AssetsRepository>();
builder.Services.AddScoped<IPhysicalAssetLocations, PhysicalAssetLocations>();
builder.Services.AddScoped<AssetChanges>();
builder.Services.AddScoped<IAssetPlacementLifecycle, AssetPlacementLifecycle>();
builder.Services.AddScoped<AssetsService>();
builder.Services.AddScoped<ComponentsService>();
builder.Services.AddScoped<RmaService>();
builder.Services.AddScoped<IAssetCatalogPort>(p => new AssetPlacementCatalog(p.GetRequiredService<IAssetsRepository>(), () =>
    builder.Configuration.GetValue<bool?>("Integrations:AssetsEnabled") != false && (!devAuth || p.GetRequiredService<DemoAssetCatalog>().IsAvailable)));
builder.Services.AddScoped<ISitesRepository, SitesRepository>();
builder.Services.AddScoped<ISpacesRepository, SpacesRepository>();
builder.Services.AddScoped<IRacksRepository, RacksRepository>();
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
builder.Services.AddScoped<IAuditOutbox, AuditOutbox>();
builder.Services.AddScoped<IAuditSink, TransactionalAuditSink>();
builder.Services.AddScoped<ISiteOperationalPolicy, SiteOperationalPolicy>();
builder.Services.AddScoped<IZonePlacementPolicy, ZonePlacementPolicy>();
if (builder.Configuration.GetValue<bool?>("Integrations:CapacityEnabled") != false) builder.Services.AddScoped<ISiteCapacityReader, SiteCapacityReader>(); else builder.Services.AddScoped<ISiteCapacityReader, UnavailableSiteCapacityReader>();
if (builder.Configuration.GetValue<bool?>("Integrations:InventoryEnabled") != false) builder.Services.AddScoped<IZoneInventoryReader, ZoneInventoryReader>(); else builder.Services.AddScoped<IZoneInventoryReader, UnavailableZoneInventoryReader>();
if (devAuth)
{
    builder.Services.AddSingleton(_ => new DemoAssetCatalog { IsAvailable = builder.Configuration.GetValue<bool?>("DemoAssets:Available") != false });
    builder.Services.AddSingleton<IIdentityLookup, DevelopmentIdentityLookup>();
    builder.Services.AddSingleton<IReservationEntitlements, DevelopmentEntitlements>();
}
else
{
    builder.Services.AddSingleton<IIdentityLookup, UnavailableIdentityLookup>();
    builder.Services.AddSingleton<IReservationEntitlements, UnavailableEntitlements>();
}
builder.Services.AddScoped<SitesService>();
builder.Services.AddScoped<SpacesService>();
builder.Services.AddScoped<RacksService>();
builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = context => context.ProblemDetails.Extensions["correlationId"] = context.HttpContext.TraceIdentifier);
builder.Services.AddOpenApi();
builder.Services.AddDataProtection().PersistKeysToFileSystem(new DirectoryInfo(Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, "..", "..", ".local", "data-protection"))));
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173").WithMethods("GET", "POST", "PUT", "DELETE").WithHeaders("Content-Type", "Authorization", "X-Dev-Actor")));
builder.Services.Configure<Microsoft.AspNetCore.Http.Json.JsonOptions>(options =>
{
    options.SerializerOptions.RespectNullableAnnotations = true;
    options.SerializerOptions.RespectRequiredConstructorParameters = true;
    options.SerializerOptions.UnmappedMemberHandling = System.Text.Json.Serialization.JsonUnmappedMemberHandling.Disallow;
    options.SerializerOptions.NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.Strict;
});
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("api", context => RateLimitPartition.GetFixedWindowLimiter(context.User.FindFirst("sub")?.Value ?? context.Connection.RemoteIpAddress?.ToString() ?? "anonymous", _ => new FixedWindowRateLimiterOptions { PermitLimit = 300, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
});
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 1024 * 1024);
var app = builder.Build();
app.Use(async (context, next) =>
{
    try
    {
        await next();
    }
    catch (AppFault error) { await Result<bool>.Failure(error.Error).Http().ExecuteAsync(context); }
    catch (BadHttpRequestException) { await Results.Problem(statusCode: 400, title: "Invalid request", extensions: new Dictionary<string, object?> { ["errorCode"] = "REQUEST_INVALID", ["correlationId"] = context.TraceIdentifier }).ExecuteAsync(context); }
    catch (Exception error) when (error is not OperationCanceledException)
    {
        app.Logger.LogError("Request failed: {ErrorType}, correlation {CorrelationId}", error.GetType().Name, context.TraceIdentifier);
        await Results.Problem(statusCode: 500, title: "Unexpected failure", extensions: new Dictionary<string, object?> { ["errorCode"] = "INTERNAL_ERROR", ["correlationId"] = context.TraceIdentifier }).ExecuteAsync(context);
    }
});
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapGet("/api/health", async (PyxisDbContext db, CancellationToken ct) => await db.Database.CanConnectAsync(ct) ? Results.Ok(new { service = "pyxis", status = "operational", db = "ok" }) : Results.Problem(statusCode: 503)).AllowAnonymous();
app.MapGet("/api/me", (IActorContext actors) => new { actors.Current.Id, actors.Current.TenantId, actors.Current.Permissions, actors.Current.Roles, development = devAuth }).RequireAuthorization();
if (app.Environment.IsDevelopment()) app.MapOpenApi().AllowAnonymous();
var api = app.MapGroup("/api/v1").RequireAuthorization().RequireRateLimiting("api");
api.MapSites();
api.MapSpaces();
api.MapRacks();
api.MapAssets();
api.MapGet("/assets/placement-catalog", async (IAssetsRepository repo, IAssetCatalogPort catalog, IActorContext actors, CancellationToken ct) =>
{
    actors.Current.Require("infrastructure:read");
    actors.Current.Require("assets:read");
    var page = await repo.Search(null, null, 1, 100, ct);
    var result = new List<Pyxis.Contracts.AssetPlacementContract>();
    foreach (var asset in page.Items)
    {
        var entry = await catalog.Find(asset.Id, ct);
        if (entry is not null)
            result.Add(entry);
    }
    return result;
}).Produces<IReadOnlyList<Pyxis.Contracts.AssetPlacementContract>>();
if (devAuth)
{

    api.MapGet("/demo/identities", (IActorContext actors) => { actors.Current.Require("infrastructure:manage"); return DevelopmentProfiles.All.Values.Select(x => new Pyxis.Contracts.IdentityRefDto(x.Id, x.Name, true)).ToArray(); }).Produces<IReadOnlyList<Pyxis.Contracts.IdentityRefDto>>();
}
if (args.Contains("--migrate") || args.Contains("--seed") || args.Contains("--demo"))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<PyxisDbContext>();
    await db.Database.MigrateAsync();
    if (args.Contains("--seed") || args.Contains("--demo"))
    {
        if (!devAuth)
            throw new InvalidOperationException("Seed is restricted to explicit Development auth.");
        await DemoSeed.Run(scope.ServiceProvider);
        if (args.Contains("--demo"))
            await DemoScenario.Run(scope.ServiceProvider);
    }
    return;
}
app.Run();
public partial class Program;
