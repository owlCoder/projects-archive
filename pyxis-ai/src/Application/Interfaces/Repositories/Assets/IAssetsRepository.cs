namespace Pyxis.Application.Assets;

// Everything the assets module persists. Collaborators that need one aspect depend on the narrower store instead.
public interface IAssetsRepository : IAssetStore, IComponentStore, IRmaStore;
