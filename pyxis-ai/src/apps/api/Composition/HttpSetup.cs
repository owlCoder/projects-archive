using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http.Json;
using Pyxis.Api.Http;
using Pyxis.Infrastructure.Auth;

namespace Pyxis.Api.Composition;

public static class HttpSetup
{
    public const string RateLimitPolicy = "api";

    private const int RequestsPerMinute = 300;
    private const long MaxRequestBodyBytes = 1024 * 1024;
    private static readonly string[] WebOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];

    public static WebApplicationBuilder AddHttpPolicies(this WebApplicationBuilder builder)
    {
        var services = builder.Services;
        services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
            context.ProblemDetails.Extensions[ProblemFields.CorrelationId] = context.HttpContext.TraceIdentifier);
        services.AddOpenApi();
        services.AddDataProtection().PersistKeysToFileSystem(DataProtectionKeys(builder.Environment));
        services.AddCors(options => options.AddDefaultPolicy(policy => policy
            .WithOrigins(WebOrigins)
            .WithMethods("GET", "POST", "PUT", "DELETE")
            .WithHeaders("Content-Type", "Authorization", DevelopmentAuthHandler.ActorHeader)));
        // Strict JSON: unknown members, missing required values and quoted numbers are rejected instead of guessed.
        services.Configure<JsonOptions>(options =>
        {
            options.SerializerOptions.RespectNullableAnnotations = true;
            options.SerializerOptions.RespectRequiredConstructorParameters = true;
            options.SerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
            options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
        });
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy(RateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                PartitionKey(context),
                _ => new FixedWindowRateLimiterOptions { PermitLimit = RequestsPerMinute, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
        });
        builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = MaxRequestBodyBytes);
        return builder;
    }

    private static string PartitionKey(HttpContext context) =>
        context.User.FindFirst(ClaimNames.Subject)?.Value ?? context.Connection.RemoteIpAddress?.ToString() ?? "anonymous";

    // Keys live in the repository's ignored .local directory, shared by every local run of the API.
    private static DirectoryInfo DataProtectionKeys(IHostEnvironment environment) =>
        new(Path.GetFullPath(Path.Combine(environment.ContentRootPath, "..", "..", ".local", "data-protection")));
}
