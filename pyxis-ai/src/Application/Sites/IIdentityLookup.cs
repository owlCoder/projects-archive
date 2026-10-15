using Pyxis.Contracts;

namespace Pyxis.Application.Sites;

public interface IIdentityLookup
{
    Task<IdentityRefDto?> Find(Guid id, CancellationToken cancellationToken);
}
