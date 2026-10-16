using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

public interface ISiteStore
{
    Task<List<Site>> ListSites(CancellationToken ct);
    Task<Site?> Site(Guid id, CancellationToken ct);

    void Add(Site site);
    void Delete(Site site);
}
