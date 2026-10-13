namespace Pyxis.Application.Racks;

// Everything the racks module persists. Collaborators that need one aspect depend on the narrower store instead.
public interface IRacksRepository : IRackStore, IReservationStore, IPlacementStore;
