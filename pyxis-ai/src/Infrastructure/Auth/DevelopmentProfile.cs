using System.Security.Claims;

namespace Pyxis.Infrastructure.Auth;

public sealed record DevelopmentProfile(Guid Id, Guid? TenantId, string Name, string Role, string[] Permissions)
{
    public ClaimsPrincipal ToPrincipal(string authenticationType)
    {
        var claims = new List<Claim>
        {
            new(ClaimNames.Subject, Id.ToString()),
            new(ClaimNames.Name, Name),
            new(ClaimNames.Role, Role)
        };
        if (TenantId.HasValue)
            claims.Add(new(ClaimNames.TenantId, TenantId.Value.ToString()));
        claims.AddRange(Permissions.Select(x => new Claim(ClaimNames.Permission, x)));
        return new(new ClaimsIdentity(claims, authenticationType, ClaimNames.Name, ClaimNames.Role));
    }
}
