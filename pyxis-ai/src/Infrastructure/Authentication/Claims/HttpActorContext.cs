using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Pyxis.Application;
using Pyxis.Domain;

namespace Pyxis.Infrastructure.Auth;

// Builds the actor from the authenticated principal only. Headers and bodies cannot select a tenant or a role.
public sealed class HttpActorContext(IHttpContextAccessor accessor) : IActorContext
{
    public Actor Current
    {
        get
        {
            var context = accessor.HttpContext
                ?? throw new AppFault(ErrorCodes.Unauthenticated, "No request identity.", ErrorKind.Forbidden);
            var user = context.User;
            if (user.Identity?.IsAuthenticated != true || !TryReadId(user.FindFirstValue(ClaimNames.Subject), out var id))
                throw new AppFault(ErrorCodes.ActorContextInvalid, "Verified subject is required.", ErrorKind.Forbidden);
            return new(id, TenantOf(user), PermissionsOf(user), RolesOf(user), context.TraceIdentifier);
        }
    }

    // A missing tenant claim means a platform actor; a present but malformed one is rejected, never ignored.
    private static Guid? TenantOf(ClaimsPrincipal user)
    {
        var claim = user.FindFirstValue(ClaimNames.TenantId);
        if (claim is null)
            return null;
        return TryReadId(claim, out var tenantId)
            ? tenantId
            : throw new AppFault(ErrorCodes.TenantScopeDenied, "Invalid tenant claim.", ErrorKind.Forbidden);
    }

    // Accepts both one claim per permission and the space-separated OAuth "scope" claim.
    private static HashSet<string> PermissionsOf(ClaimsPrincipal user) =>
        user.FindAll(ClaimNames.Permission).Select(x => x.Value)
            .Concat(user.FindAll(ClaimNames.Scope).SelectMany(x => x.Value.Split(' ', StringSplitOptions.RemoveEmptyEntries)))
            .ToHashSet(StringComparer.Ordinal);

    private static HashSet<string> RolesOf(ClaimsPrincipal user) =>
        user.FindAll(ClaimNames.Role).Select(x => x.Value).ToHashSet(StringComparer.Ordinal);

    private static bool TryReadId(string? value, out Guid id) => Guid.TryParse(value, out id) && id != Guid.Empty;
}
