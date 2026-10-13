using Pyxis.Domain.Assets;

namespace Pyxis.Application.Assets;

// Appends one history entry per change; "before" is captured by the caller ahead of the state transition.
public sealed class AssetChanges(IAssetsRepository repo, TimeProvider clock)
{
    public void Record(Asset asset, Actor actor, string action, LifecycleStatus before, string detail) =>
        repo.Add(new AssetChange(asset.Id, action, before, asset.Status, detail, actor.Id, clock.GetUtcNow(), actor.CorrelationId));
}
