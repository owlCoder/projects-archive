using Microsoft.EntityFrameworkCore;
using Pyxis.Database.Persistence;

namespace Pyxis.Api.Development;

// One-shot maintenance modes of the API executable: apply migrations and, in development only, load demo data.
public static class StartupCommands
{
    private const string Migrate = "--migrate";
    private const string Seed = "--seed";
    private const string Demo = "--demo";

    public static bool IsRequested(string[] args) => args.Any(x => x is Migrate or Seed or Demo);

    public static async Task Run(WebApplication app, string[] args, bool isDevelopmentAuth)
    {
        using var scope = app.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<PyxisDbContext>().Database.MigrateAsync();
        var seed = args.Contains(Seed) || args.Contains(Demo);
        if (!seed)
            return;
        if (!isDevelopmentAuth)
            throw new InvalidOperationException("Seed is restricted to explicit Development auth.");
        await DemoSeed.Run(scope.ServiceProvider);
        if (args.Contains(Demo))
            await DemoScenario.Run(scope.ServiceProvider);
    }
}
