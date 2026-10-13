using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Assets;
using Pyxis.Domain.Security;

namespace Pyxis.Application.Assets;

public sealed class ComponentsService(IAssetsRepository repo, AssetAccess access, AssetChanges changes, UseCases useCases)
{
    private const int MaxComponents = 100;

    public Task<Result<IReadOnlyList<ComponentDto>>> List(Guid assetId, CancellationToken ct) =>
        useCases.Read<IReadOnlyList<ComponentDto>>(Permissions.AssetsRead, async (actor, token) =>
        {
            await access.Visible(assetId, actor, token);
            return (await repo.Components(assetId, token)).Select(x => x.Dto()).ToArray();
        }, ct);

    public Task<Result<ComponentDto>> Add(Guid assetId, ComponentInput input, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.ComponentAdded, async (actor, token) =>
        {
            var (asset, _) = await access.Visible(assetId, actor, token);
            asset.CheckComponentChange();
            var type = Text.EnumValue<ComponentType>(input.Type, ErrorCodes.ComponentTypeInvalid);
            var component = new AssetComponent(assetId, input.Slot, input.Name, type, input.SerialNumber, input.Quantity);
            var existing = await repo.Components(assetId, token);
            Flow.Require(existing.All(x => x.Slot != component.Slot), ErrorCodes.ComponentSlotExists, "The component slot is already occupied.");
            Flow.Require(
                existing.Count < MaxComponents,
                ErrorCodes.ComponentLimit, "A server supports up to 100 component entries.", ErrorKind.Validation);
            repo.Add(component);
            changes.Record(
                asset, actor, AssetChangeActions.ComponentAdded, asset.Status,
                $"{component.Slot}: {component.Name}, quantity {component.Quantity}");
            return component.Dto();
        }, ct);

    public Task<Result<bool>> Remove(Guid assetId, Guid componentId, CancellationToken ct) =>
        useCases.Write(Permissions.AssetsManage, AssetsAudit.ComponentRemoved, async (actor, token) =>
        {
            var (asset, _) = await access.Visible(assetId, actor, token);
            asset.CheckComponentChange();
            var component = Flow.Found(await repo.Component(componentId, assetId, token), ErrorCodes.ComponentNotFound);
            repo.Remove(component);
            changes.Record(asset, actor, AssetChangeActions.ComponentRemoved, asset.Status, $"{component.Slot}: {component.Name}");
            return true;
        }, ct, assetId);
}
