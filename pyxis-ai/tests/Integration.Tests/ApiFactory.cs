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
