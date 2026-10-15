using Pyxis.Application.Spaces;
using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Racks;
using Pyxis.Domain.Security;

namespace Pyxis.Application.Racks;

public sealed class RacksService(IRacksRepository repo, RackAccess access, RackLayoutReader layouts, UseCases useCases, TimeProvider clock)
{
    private const int MaxPlacementTargets = 100;

    public Task<Result<IReadOnlyList<RackDto>>> List(Guid zoneId, CancellationToken ct) =>
        useCases.Read<IReadOnlyList<RackDto>>(Permissions.InfrastructureRead, async (actor, token) =>
        {
            await access.VisibleZone(zoneId, actor, token);
            return (await repo.Racks(zoneId, token)).Select(x => x.Dto()).ToArray();
        }, ct);

    public Task<Result<RackDto>> Get(Guid id, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (actor, token) => (await access.VisibleRack(id, actor, token)).Rack.Dto(), ct);

    public Task<Result<RackLayoutDto>> Layout(Guid id, DateTimeOffset? atUtc, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (actor, token) =>
        {
            var at = atUtc ?? clock.GetUtcNow();
            Utc.Require(at);
            var (rack, zone) = await access.VisibleRack(id, actor, token);
            return await layouts.Layout(rack, at, zone.IsPlacementAllowed, token);
        }, ct);

    public async Task<Result<CapacityDto>> Occupancy(Guid id, DateTimeOffset? atUtc, CancellationToken ct) =>
        (await Layout(id, atUtc, ct)).Map(x => x.Capacity);

    // Racks the caller could install into right now: active, with an operational parent chain and an accessible zone.
    public Task<Result<IReadOnlyList<PlacementTargetDto>>> PlacementTargets(CancellationToken ct) =>
        useCases.Read<IReadOnlyList<PlacementTargetDto>>(Permissions.InfrastructureRead, async (actor, token) =>
        {
            var targets = new List<PlacementTargetDto>();
            var zones = new Dictionary<Guid, ZoneReadContract>();
            for (var page = 1; targets.Count < MaxPlacementTargets; page++)
            {
                var batch = await repo.ActiveRacks(page, Paging.MaxPageSize, token);
                foreach (var rack in batch)
                {
                    if (!zones.TryGetValue(rack.ZoneId, out var zone))
                        zones[rack.ZoneId] = zone = await access.Zone(rack.ZoneId, token);
                    if (zone.IsPlacementAllowed && actor.CanAccess(zone))
                        targets.Add(new(rack.Id, rack.Code, zone.SiteCode, zone.ZoneCode, rack.Label(zone)));
                }
                if (batch.Count < Paging.MaxPageSize)
                    break;
            }
            return targets.Take(MaxPlacementTargets).ToArray();
        }, ct);

    public Task<Result<RackDto>> Create(Guid zoneId, RackInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, RacksAudit.RackCreated, async (actor, token) =>
        {
            await access.OperationalZone(zoneId, actor, token);
            var rack = new Rack(zoneId, input.Code, input.Name, input.HeightU, input.WeightLimitKg);
            repo.Add(rack);
            return rack.Dto();
        }, ct);

    public Task<Result<RackDto>> Update(Guid id, RackInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, RacksAudit.RackUpdated, async (actor, token) =>
        {
            var (rack, _) = await access.VisibleRack(id, actor, token);
            (await repo.Occupancy(rack, token)).RequireResizable(input.HeightU, input.WeightLimitKg, clock.GetUtcNow());
            rack.Update(input.Name, input.HeightU, input.WeightLimitKg, input.Version);
            return rack.Dto();
        }, ct);

    // Deactivation is always allowed; reactivation needs an operational parent chain.
    public Task<Result<RackDto>> SetActive(Guid id, bool active, long version, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, RacksAudit.RackStatusChanged, async (actor, token) =>
        {
            var rack = Flow.Found(await repo.Rack(id, token));
            if (active)
                await access.OperationalZone(rack.ZoneId, actor, token);
            else
                await access.VisibleZone(rack.ZoneId, actor, token);
            rack.SetActive(active, version);
            return rack.Dto();
        }, ct);
}
