using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Pyxis.Database.Persistence;

// Used only by `dotnet ef`; the password comes from the environment, never from source.
public sealed class DesignFactory : IDesignTimeDbContextFactory<PyxisDbContext>
{
    private const string ConnectionVariable = "ConnectionStrings__Pyxis";
    private const string LocalDefault = "Host=127.0.0.1;Port=5438;Database=pyxis;Username=pyxis";

    public PyxisDbContext CreateDbContext(string[] args)
    {
        var connection = Environment.GetEnvironmentVariable(ConnectionVariable) ?? LocalDefault;
        return new(new DbContextOptionsBuilder<PyxisDbContext>().UseNpgsql(connection).Options);
    }
}
