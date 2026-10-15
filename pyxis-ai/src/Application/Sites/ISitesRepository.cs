namespace Pyxis.Application.Sites;

// Everything the sites module persists. Collaborators that need one aspect depend on the narrower store instead.
public interface ISitesRepository : ISiteStore, IRegionStore, ISiteStructureStore, ISiteGovernanceStore;
