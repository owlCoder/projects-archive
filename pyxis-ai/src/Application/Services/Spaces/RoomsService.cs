using Pyxis.Application.Sites;
using Pyxis.Contracts;
using Pyxis.Domain.Security;
using Pyxis.Domain.Spaces;

namespace Pyxis.Application.Spaces;

public sealed class RoomsService(ISpacesRepository repo, ISiteOperationalPolicy sites, UseCases useCases)
{
    public Task<Result<IReadOnlyList<RoomDto>>> List(Guid buildingId, CancellationToken ct) =>
        useCases.Read<IReadOnlyList<RoomDto>>(Permissions.InfrastructureRead, async (_, token) =>
        {
            await sites.ByBuilding(buildingId, token);
            return (await repo.Rooms(buildingId, token)).Select(x => x.Dto()).ToArray();
        }, ct);

    public Task<Result<RoomDto>> Get(Guid id, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (_, token) =>
        {
            var room = Flow.Found(await repo.Room(id, token));
            await sites.ByBuilding(room.BuildingId, token);
            return room.Dto();
        }, ct);

    public Task<Result<RoomDto>> Add(Guid buildingId, RoomInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.RoomCreated, async (_, token) =>
        {
            await sites.RequireOperationalBuilding(buildingId, token);
            var room = new Room(buildingId, input.Code, input.Name);
            repo.Add(room);
            return room.Dto();
        }, ct);

    public Task<Result<RoomDto>> Update(Guid id, RoomInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.RoomUpdated, async (_, token) =>
        {
            var room = Flow.Found(await repo.Room(id, token));
            await sites.ByBuilding(room.BuildingId, token);
            room.Update(input.Code, input.Name, input.Version);
            return room.Dto();
        }, ct);

    // Deactivation is always allowed; reactivation needs an operational parent.
    public Task<Result<RoomDto>> SetActive(Guid id, bool active, long version, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.RoomStatusChanged, async (_, token) =>
        {
            var room = Flow.Found(await repo.Room(id, token));
            if (active)
                await sites.RequireOperationalBuilding(room.BuildingId, token);
            room.SetActive(active, version);
            return room.Dto();
        }, ct);
}
