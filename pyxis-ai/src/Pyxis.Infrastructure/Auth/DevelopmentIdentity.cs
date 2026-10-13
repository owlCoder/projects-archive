using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Pyxis.Application;
using Pyxis.Contracts;
namespace Pyxis.Infrastructure.Auth;

public static class DemoIds
{
    public static readonly Guid Admin = Guid.Parse("d0000000-0000-0000-0000-000000000001");
    public static readonly Guid TenantA = Guid.Parse("a1000000-0000-0000-0000-000000000001");
    public static readonly Guid TenantB = Guid.Parse("b1000000-0000-0000-0000-000000000002");
    public static readonly Guid RackOne = Guid.Parse("60000000-0000-0000-0000-000000000001");
    public static readonly Guid RackTwo = Guid.Parse("60000000-0000-0000-0000-000000000002");
}
public sealed record DevelopmentProfile(Guid Id, Guid? TenantId, string Name, string Role, string[] Permissions);
public static class DevelopmentProfiles
{
    public static readonly IReadOnlyDictionary<string, DevelopmentProfile> All = new Dictionary<string, DevelopmentProfile>
    {
        ["infra-admin"] = new(DemoIds.Admin, null, "Infra administrator", "InfrastructureAdmin", ["infrastructure:read", "infrastructure:manage", "zone:restricted:manage", "assets:read", "assets:manage"]),
        ["operator"] = new(Guid.Parse("d0000000-0000-0000-0000-000000000002"), null, "Read-only operator", "Operator", ["infrastructure:read", "assets:read"]),
        ["technician"] = new(Guid.Parse("d0000000-0000-0000-0000-000000000003"), null, "Technician", "Operator", ["infrastructure:read", "infrastructure:manage", "assets:read", "assets:manage"]),
        ["tenant-a"] = new(Guid.Parse("d0000000-0000-0000-0000-000000000004"), DemoIds.TenantA, "Tenant A", "TenantUser", ["reservations:own"]),
        ["tenant-b"] = new(Guid.Parse("d0000000-0000-0000-0000-000000000005"), DemoIds.TenantB, "Tenant B", "TenantUser", ["reservations:own"]),
        ["unauthorized"] = new(Guid.Parse("d0000000-0000-0000-0000-000000000006"), null, "No permissions", "Guest", [])
    };
}
public sealed class DevelopmentAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var profileName = Request.Headers["X-Dev-Actor"].ToString();
        if (!DevelopmentProfiles.All.TryGetValue(profileName, out var profile))
            return Task.FromResult(AuthenticateResult.NoResult());
        var claims = new List<Claim> { new("sub", profile.Id.ToString()), new("name", profile.Name), new("role", profile.Role) };
        if (profile.TenantId.HasValue)
            claims.Add(new("tenant_id", profile.TenantId.Value.ToString()));
        claims.AddRange(profile.Permissions.Select(x => new Claim("permission", x)));
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(new ClaimsIdentity(claims, Scheme.Name, "name", "role")), Scheme.Name)));
    }
}
public sealed class HttpActorContext(IHttpContextAccessor accessor) : IActorContext
{
    public Actor Current
    {
        get
        {
            var context = accessor.HttpContext ?? throw new AppFault("UNAUTHENTICATED", "No request identity.", ErrorKind.Forbidden);
            var user = context.User;
            if (user.Identity?.IsAuthenticated != true || !Guid.TryParse(user.FindFirstValue("sub"), out var id) || id == Guid.Empty)
                throw new AppFault("ACTOR_CONTEXT_INVALID", "Verified subject is required.", ErrorKind.Forbidden);
            Guid? tenant = null;
            var claim = user.FindFirstValue("tenant_id");
            if (claim is not null)
            {
                if (!Guid.TryParse(claim, out var parsed) || parsed == Guid.Empty)
                    throw new AppFault("TENANT_SCOPE_DENIED", "Invalid tenant claim.", ErrorKind.Forbidden);
                tenant = parsed;
            }
            var permissions = user.FindAll("permission").Select(x => x.Value).Concat(user.FindAll("scope").SelectMany(x => x.Value.Split(' ', StringSplitOptions.RemoveEmptyEntries))).ToHashSet(StringComparer.Ordinal);
            return new(id, tenant, permissions, user.FindAll("role").Select(x => x.Value).ToHashSet(StringComparer.Ordinal), context.TraceIdentifier);
        }
    }
}
public sealed class DevelopmentIdentityLookup : IIdentityLookup
{
    public Task<IdentityRefDto?> Find(Guid id, CancellationToken ct)
    {
        var p = DevelopmentProfiles.All.Values.FirstOrDefault(x => x.Id == id);
        return Task.FromResult(p is null ? null : new IdentityRefDto(p.Id, p.Name, true));
    }
}
public sealed class UnavailableIdentityLookup : IIdentityLookup
{
    public Task<IdentityRefDto?> Find(Guid id, CancellationToken ct) => throw new AppFault("IDENTITY_LOOKUP_UNAVAILABLE", "Identity integration is not configured.", ErrorKind.Unavailable);
}
public sealed class DevelopmentEntitlements : IReservationEntitlements
{
    public Task<bool> CanReserve(Guid tenantId, Guid rackId, CancellationToken ct) => Task.FromResult((tenantId == DemoIds.TenantA || tenantId == DemoIds.TenantB) && (rackId == DemoIds.RackOne || rackId == DemoIds.RackTwo));
}
public sealed class UnavailableEntitlements : IReservationEntitlements
{
    public Task<bool> CanReserve(Guid tenantId, Guid rackId, CancellationToken ct) => Task.FromResult(false);
}
