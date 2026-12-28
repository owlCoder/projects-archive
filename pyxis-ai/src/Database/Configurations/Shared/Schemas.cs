namespace Pyxis.Database.Persistence;

// One physical database; each module owns the tables in its own schema.
internal static class Schemas
{
    public const string Sites = "sites";
    public const string Spaces = "spaces";
    public const string Racks = "racks";
    public const string Assets = "assets";
    public const string Audit = "platform_audit";
}
