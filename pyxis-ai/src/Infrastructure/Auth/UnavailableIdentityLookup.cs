using Pyxis.Application;
using Pyxis.Application.Sites;
using Pyxis.Contracts;
using Pyxis.Domain;

namespace Pyxis.Infrastructure.Auth;

// Registered when no identity integration is configured: lookups fail loudly instead of inventing identities.
public sealed class UnavailableIdentityLookup : IIdentityLookup
{
    public Task<IdentityRefDto?> Find(Guid id, CancellationToken ct) =>
        throw new AppFault(ErrorCodes.IdentityLookupUnavailable, "Identity integration is not configured.", ErrorKind.Unavailable);
}
