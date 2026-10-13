using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using NUnit.Framework;
using Pyxis.Api.Development;
using Pyxis.Database.Persistence;
using Pyxis.Infrastructure.Auth;
using Pyxis.Infrastructure.ExternalAssets;
using Testcontainers.PostgreSql;
namespace Pyxis.Integration.Tests;

public sealed class ApiFactory(string connection, string environment = "Development", IReadOnlyDictionary<string, string?>? settings = null) : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(environment);
        builder.UseSetting("ConnectionStrings:Pyxis", connection);
        builder.UseSetting("Auth:EnableDevelopment", "true");
        foreach (var setting in settings ?? new Dictionary<string, string?>())
            builder.UseSetting(setting.Key, setting.Value);
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?> { ["ConnectionStrings:Pyxis"] = connection, ["Auth:EnableDevelopment"] = "true" }.Concat(settings ?? new Dictionary<string, string?>())));
        builder.ConfigureLogging(logging => logging.ClearProviders());
    }
}
[NonParallelizable]
public abstract class ApiFixture
{
    protected PostgreSqlContainer Postgres = null!;
    protected ApiFactory Factory = null!;
    protected HttpClient Admin = null!;
    protected static readonly Guid SiteId = Guid.Parse("10000000-0000-0000-0000-000000000001");
    protected static readonly Guid BuildingId = Guid.Parse("30000000-0000-0000-0000-000000000001");
    protected static readonly Guid RoomId = Guid.Parse("40000000-0000-0000-0000-000000000001");
    protected static readonly Guid ZoneId = Guid.Parse("50000000-0000-0000-0000-000000000001");
    protected static readonly Guid AssetA = Guid.Parse("a0000000-0000-0000-0000-000000000001");
    protected static readonly Guid AssetSwitch = Guid.Parse("a0000000-0000-0000-0000-000000000002");
    protected static readonly Guid AssetB = Guid.Parse("a0000000-0000-0000-0000-000000000003");
    protected static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    [OneTimeSetUp]
    public async Task Start()
    {
        Postgres = new PostgreSqlBuilder("postgres:18.4").WithPassword(Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(24))).Build();
        await Postgres.StartAsync();
        Factory = new(Postgres.GetConnectionString());
        Admin = Client("infra-admin");
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<PyxisDbContext>();
        await db.Database.MigrateAsync();
    }
    [SetUp]
    public async Task ResetOnlyDisposableContainer()
    {
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<PyxisDbContext>();
        Assert.That(db.Database.GetConnectionString() == Postgres.GetConnectionString(), Is.True, "Refusing to reset a database outside this Testcontainer.");
        await db.Database.ExecuteSqlRawAsync("TRUNCATE assets.asset_changes, assets.asset_components, assets.rma_cases, assets.assets, platform_audit.audit_events, sites.geo_regions, sites.data_center_sites, sites.facilities, sites.buildings, sites.site_responsibilities, sites.continuity_plans, spaces.rooms, spaces.zones, spaces.space_expansion_plans, racks.racks, racks.rack_reservations, racks.rack_placements CASCADE");
        Factory.Services.GetRequiredService<DemoAssetCatalog>().IsAvailable = true;
        await DemoSeed.Run(scope.ServiceProvider);
    }
    [OneTimeTearDown]
    public async Task Stop()
    {
        Admin?.Dispose();
        if (Factory is not null)
            await Factory.DisposeAsync();
        if (Postgres is not null)
            await Postgres.DisposeAsync();
    }
    protected HttpClient Client(string? actor, WebApplicationFactory<Program>? factory = null)
    {
        var client = (factory ?? Factory).CreateClient();
        if (actor is not null)
            client.DefaultRequestHeaders.Add("X-Dev-Actor", actor);
        return client;
    }
    protected static async Task<JsonElement> Send(HttpClient client, HttpMethod method, string path, object? body = null, HttpStatusCode expected = HttpStatusCode.OK)
    {
        using var request = new HttpRequestMessage(method, path.StartsWith("/api/") ? path : "/api/v1" + path);
        if (body is not null)
            request.Content = JsonContent.Create(body, options: JsonOptions);
        using var response = await client.SendAsync(request);
        var text = await response.Content.ReadAsStringAsync();
        Assert.That(response.StatusCode, Is.EqualTo(expected), $"{method} {path}: {text}");
        return string.IsNullOrEmpty(text) ? default : JsonDocument.Parse(text).RootElement.Clone();
    }
    protected static Guid Id(JsonElement element) => element.GetProperty("id").GetGuid();
    protected static object Window(int start = 11, int height = 4, string? key = null, DateTimeOffset? from = null, DateTimeOffset? until = null) => new { startU = start, heightU = height, fromUtc = from ?? DateTimeOffset.UtcNow.AddSeconds(-1), untilUtc = until ?? DateTimeOffset.UtcNow.AddHours(1), requestKey = key ?? Guid.NewGuid().ToString() };
    protected static async Task Error(HttpClient client, HttpMethod method, string path, object? body, HttpStatusCode status, string code)
    {
        var result = await Send(client, method, path, body, status);
        Assert.That(result.GetProperty("errorCode").GetString(), Is.EqualTo(code));
    }
}
