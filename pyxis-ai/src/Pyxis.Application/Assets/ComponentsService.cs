using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Assets;
namespace Pyxis.Application.Assets;

public sealed class ComponentsService(IAssetsRepository repo, IActorContext actors, IUnitOfWork work, IPhysicalAssetLocations locations, AssetChanges changes)
{
    public Task<Result<IReadOnlyList<ComponentDto>>> List(Guid assetId, CancellationToken ct) => Flow.Run<IReadOnlyList<ComponentDto>>(async () =>
    {
        var actor = actors.Current;
        actor.Require("assets:read");
        Flow.Found(await repo.Asset(assetId, ct), "ASSET_NOT_FOUND");
        await locations.Read(assetId, actor, ct);
        return (await repo.Components(assetId, ct)).Select(x => x.Dto()).ToArray();
    });
    public Task<Result<ComponentDto>> Add(Guid assetId, ComponentInput input, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = actors.Current;
        actor.Require("assets:manage");
        return await work.Write(actor, "assets.components.add", async token =>
        {
            var asset = Flow.Found(await repo.Asset(assetId, token), "ASSET_NOT_FOUND");
            asset.CheckComponentChange();
            await locations.Read(assetId, actor, token);
            var existing = await repo.Components(assetId, token);
            Flow.Require(!existing.Any(x => x.Slot == Text.Code(input.Slot)), "COMPONENT_SLOT_EXISTS", "The component slot is already occupied.");
            Flow.Require(existing.Count < 100, "COMPONENT_LIMIT", "A server supports up to 100 component entries.", ErrorKind.Validation);
            var component = new AssetComponent(assetId, input.Slot, input.Name, Text.EnumValue<ComponentType>(input.Type, "COMPONENT_TYPE_INVALID"), input.SerialNumber, input.Quantity);
            repo.Add(component);
            changes.Record(asset, actor, "ComponentAdded", asset.Status, $"{component.Slot}: {component.Name}, quantity {component.Quantity}");
            return component.Dto();
        }, ct);
    });
    public Task<Result<bool>> Remove(Guid assetId, Guid componentId, CancellationToken ct) => Flow.Run(async () =>
    {
        var actor = actors.Current;
        actor.Require("assets:manage");
        return await work.Write(actor, "assets.components.remove", async token =>
        {
            var asset = Flow.Found(await repo.Asset(assetId, token), "ASSET_NOT_FOUND");
            asset.CheckComponentChange();
            await locations.Read(assetId, actor, token);
            var component = Flow.Found(await repo.Component(componentId, assetId, token), "COMPONENT_NOT_FOUND");
            repo.Remove(component);
            changes.Record(asset, actor, "ComponentRemoved", asset.Status, $"{component.Slot}: {component.Name}");
            return true;
        }, ct, assetId);
    });
}
