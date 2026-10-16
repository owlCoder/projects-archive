using Pyxis.Contracts;

namespace Pyxis.Application.Assets;

// Where an asset is installed, as published by the racks module. Both calls enforce the caller's infrastructure scope.
public interface IPhysicalAssetLocations
{
    Task<PhysicalAssetLocation?> Read(Guid assetId, Actor actor, CancellationToken ct);

    // Runs inside the caller's unit of work and never opens a transaction of its own.
    Task Release(Guid assetId, Actor actor, CancellationToken ct);
}
