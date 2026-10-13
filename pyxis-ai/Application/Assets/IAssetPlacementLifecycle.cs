namespace Pyxis.Application.Assets;

// Called by the racks module inside its unit of work so placement, lifecycle and history commit together.
public interface IAssetPlacementLifecycle
{
    Task Installed(Guid assetId, Actor actor, Guid rackId, int startU, CancellationToken ct);
    Task Moved(Guid assetId, Actor actor, Guid rackId, int startU, CancellationToken ct);
}
