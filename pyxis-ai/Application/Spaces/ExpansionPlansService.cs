using Pyxis.Application.Sites;
using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Security;
using Pyxis.Domain.Spaces;

namespace Pyxis.Application.Spaces;

public sealed class ExpansionPlansService(ISpacesRepository repo, ISiteOperationalPolicy sites, UseCases useCases, TimeProvider clock)
{
    public Task<Result<IReadOnlyList<ExpansionDto>>> List(Guid buildingId, CancellationToken ct) =>
        useCases.Read<IReadOnlyList<ExpansionDto>>(Permissions.InfrastructureRead, async (_, token) =>
        {
            await sites.ByBuilding(buildingId, token);
            return (await repo.Expansions(buildingId, token)).Select(x => x.Dto()).ToArray();
        }, ct);

    public Task<Result<ExpansionDto>> Add(Guid buildingId, ExpansionInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.ExpansionCreated, async (_, token) =>
        {
            await sites.RequireOperationalBuilding(buildingId, token);
            Flow.Require(
                input.TargetUtc > clock.GetUtcNow(),
                ErrorCodes.ExpansionTargetInvalid, "Target must be in the future.", ErrorKind.Validation);
            var purpose = Text.EnumValue<Purpose>(input.Purpose, ErrorCodes.ZonePurposeInvalid);
            var plan = new ExpansionPlan(
                buildingId, input.RoomCode, input.RoomName, input.ZoneCode, input.ZoneName, purpose, input.AreaM2, input.TargetUtc);
            repo.Add(plan);
            return plan.Dto();
        }, ct);

    public Task<Result<ExpansionDto>> Approve(Guid id, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.ExpansionApproved, async (_, token) =>
        {
            var plan = Flow.Found(await repo.Expansion(id, token));
            await sites.RequireOperationalBuilding(plan.BuildingId, token);
            plan.Approve();
            return plan.Dto();
        }, ct);

    // Idempotent: applying an already applied plan returns it unchanged instead of creating a second room.
    public Task<Result<ExpansionDto>> Apply(Guid id, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, SpacesAudit.ExpansionApplied, async (_, token) =>
        {
            var plan = Flow.Found(await repo.Expansion(id, token));
            if (plan.Status == ExpansionStatus.Applied)
                return plan.Dto();
            await sites.RequireOperationalBuilding(plan.BuildingId, token);
            Flow.Require(plan.Status == ExpansionStatus.Approved, ErrorCodes.ExpansionNotApproved, "Approve before applying.");
            var room = new Room(plan.BuildingId, plan.RoomCode, plan.RoomName);
            var zone = new Zone(room.Id, plan.ZoneCode, plan.ZoneName, plan.Purpose);
            repo.Add(room);
            repo.Add(zone);
            plan.Apply(room.Id);
            return plan.Dto();
        }, ct);
}
