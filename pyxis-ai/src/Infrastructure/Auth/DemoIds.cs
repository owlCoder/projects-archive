namespace Pyxis.Infrastructure.Auth;

// Fixed identifiers shared by the development seed, the development adapters and the tests.
public static class DemoIds
{
    public static readonly Guid Admin = Guid.Parse("d0000000-0000-0000-0000-000000000001");
    public static readonly Guid TenantA = Guid.Parse("a1000000-0000-0000-0000-000000000001");
    public static readonly Guid TenantB = Guid.Parse("b1000000-0000-0000-0000-000000000002");
    public static readonly Guid RackOne = Guid.Parse("60000000-0000-0000-0000-000000000001");
    public static readonly Guid RackTwo = Guid.Parse("60000000-0000-0000-0000-000000000002");
}
