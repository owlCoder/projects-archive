using Pyxis.Contracts;
using Pyxis.Domain.Assets;
namespace Pyxis.Application.Assets;

public interface IAssetsRepository
{
    Task<Asset?> Asset(Guid id, CancellationToken ct);
    Task<Page<Asset>> Search(string? query, LifecycleStatus? status, int page, int size, CancellationToken ct);
    Task<Page<AssetChange>> History(Guid id, int page, int size, CancellationToken ct);
    Task<IReadOnlyList<AssetComponent>> Components(Guid id, CancellationToken ct);
    Task<AssetComponent?> Component(Guid id, Guid assetId, CancellationToken ct);
    Task<Page<RmaCase>> Rmas(Guid id, int page, int size, CancellationToken ct);
    Task<bool> HasActiveRma(Guid id, CancellationToken ct);
    Task<RmaCase?> Rma(Guid id, CancellationToken ct);
    void Add(Asset asset);
    void Add(AssetComponent component);
    void Add(RmaCase rma);
    void Add(AssetChange change);
    void Remove(AssetComponent component);
}
public interface IPhysicalAssetLocations
{
    Task<PhysicalAssetLocation?> Read(Guid assetId, Actor actor, CancellationToken ct);
    // Called only inside the shared admission transaction; never starts a second transaction.
    Task Release(Guid assetId, Actor actor, CancellationToken ct);
}
public interface IAssetPlacementLifecycle
{
    Task Installed(Guid assetId, Actor actor, Guid rackId, int startU, CancellationToken ct);
    Task Moved(Guid assetId, Actor actor, Guid rackId, int startU, CancellationToken ct);
}
public static class AssetMapping
{
    public static AssetDto Dto(this Asset x) => new(x.Id, x.Code, x.Name, x.Type.ToString(), x.SerialNumber, x.HeightU, x.WeightKg, x.AllowedPurposes.Split(','), x.Status.ToString(), x.ReceivedAtUtc, x.Version);
    public static ComponentDto Dto(this AssetComponent x) => new(x.Id, x.AssetId, x.Slot, x.Name, x.Type.ToString(), x.SerialNumber, x.Quantity);
    public static RmaDto Dto(this RmaCase x) => new(x.Id, x.AssetId, x.Reference, x.Reason, x.Status.ToString(), x.OpenedAtUtc, x.Resolution, x.ResolvedAtUtc, x.Version);
    public static AssetChangeDto Dto(this AssetChange x) => new(x.Id, x.Action, x.Before.ToString(), x.After.ToString(), x.Detail, x.ActorId, x.AtUtc, x.CorrelationId);
}
