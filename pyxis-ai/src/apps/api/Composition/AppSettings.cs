namespace Pyxis.Api.Composition;

// Every configuration value the composition root reads, resolved once at startup.
public sealed record AppSettings(
    bool UseDevelopmentAuth,
    string? AuthAuthority,
    string? AuthAudience,
    string ConnectionString,
    bool AssetsEnabled,
    bool CapacityEnabled,
    bool InventoryEnabled,
    bool DemoAssetsAvailable)
{
    public const string ConnectionName = "Pyxis";

    public static AppSettings From(IConfiguration configuration, IHostEnvironment environment)
    {
        // Development auth needs both the Development environment and an explicit opt-in; a stray flag in production is ignored.
        var useDevelopmentAuth = environment.IsDevelopment() && configuration.GetValue<bool>("Auth:EnableDevelopment");
        var authority = configuration["Auth:Authority"];
        var audience = configuration["Auth:Audience"];
        if (!useDevelopmentAuth && !IsValidJwtConfiguration(authority, audience))
        {
            throw new InvalidOperationException(
                "Production authentication requires HTTPS Auth:Authority and Auth:Audience; development auth is disabled.");
        }
        var connection = configuration.GetConnectionString(ConnectionName)
            ?? throw new InvalidOperationException("ConnectionStrings:Pyxis is required.");
        return new(
            useDevelopmentAuth, authority, audience, connection,
            AssetsEnabled: IsEnabled(configuration, "Integrations:AssetsEnabled"),
            CapacityEnabled: IsEnabled(configuration, "Integrations:CapacityEnabled"),
            InventoryEnabled: IsEnabled(configuration, "Integrations:InventoryEnabled"),
            DemoAssetsAvailable: IsEnabled(configuration, "DemoAssets:Available"));
    }

    private static bool IsValidJwtConfiguration(string? authority, string? audience) =>
        Uri.TryCreate(authority, UriKind.Absolute, out var url) && url.Scheme == Uri.UriSchemeHttps && !string.IsNullOrWhiteSpace(audience);

    // Integrations are on unless explicitly switched off.
    private static bool IsEnabled(IConfiguration configuration, string key) => configuration.GetValue<bool?>(key) != false;
}
