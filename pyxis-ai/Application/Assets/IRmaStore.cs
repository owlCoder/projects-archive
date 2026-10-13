using Pyxis.Contracts;
using Pyxis.Domain.Assets;

namespace Pyxis.Application.Assets;

public interface IRmaStore
{
    Task<RmaCase?> Rma(Guid id, CancellationToken ct);
    Task<Page<RmaCase>> Rmas(Guid assetId, int page, int size, CancellationToken ct);
    Task<bool> HasActiveRma(Guid assetId, CancellationToken ct);

    void Add(RmaCase rma);
}
