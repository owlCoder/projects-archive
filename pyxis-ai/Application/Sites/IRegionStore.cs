using Pyxis.Domain.Sites;

namespace Pyxis.Application.Sites;

public interface IRegionStore
{
    Task<Region?> Region(Guid id, CancellationToken ct);
    Task<List<Region>> Regions(CancellationToken ct);

    void Add(Region region);
    void Delete(Region region);
}
