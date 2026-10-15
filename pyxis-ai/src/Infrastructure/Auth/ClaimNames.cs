namespace Pyxis.Infrastructure.Auth;

// Claim types read from a verified token; inbound claim mapping is disabled so these are the raw JWT names.
public static class ClaimNames
{
    public const string Subject = "sub";
    public const string Name = "name";
    public const string Role = "role";
    public const string TenantId = "tenant_id";
    public const string Permission = "permission";
    public const string Scope = "scope";
}
