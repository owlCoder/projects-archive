using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Racks;
using Pyxis.Domain.Security;

namespace Pyxis.Application.Racks;

public sealed class ReservationsService(
    IRacksRepository repo, RackAccess access, UseCases useCases, IReservationEntitlements entitlements, TimeProvider clock)
{
    // Tolerates request latency and small clock differences for a reservation meant to start "now".
    private static readonly TimeSpan StartTolerance = TimeSpan.FromMinutes(5);

    public Task<Result<Page<ReservationDto>>> ForRack(Guid rackId, int page, int size, CancellationToken ct) =>
        useCases.Read(Permissions.InfrastructureRead, async (actor, token) =>
        {
            Paging.Validate(page, size);
            await access.VisibleRack(rackId, actor, token);
            return (await repo.ReservationsForRack(rackId, page, size, token)).Map(x => x.Dto());
        }, ct);

    public Task<Result<Page<ReservationDto>>> ListOwn(int page, int size, CancellationToken ct) =>
        useCases.ReadOwn(async (_, tenantId, token) =>
        {
            Paging.Validate(page, size);
            return (await repo.ReservationsForTenant(tenantId, page, size, token)).Map(x => x.Dto());
        }, ct);

    public Task<Result<ReservationDto>> GetOwn(Guid id, CancellationToken ct) =>
        useCases.ReadOwn(async (_, tenantId, token) => Flow.Found(await repo.OwnReservation(id, tenantId, token)).Dto(), ct);

    public Task<Result<ReservationDto>> Reserve(Guid rackId, ReservationInput input, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, RacksAudit.Reserved, (actor, token) =>
            Reserve(rackId, input, actor, tenantId: null, token), ct);

    public Task<Result<ReservationDto>> ReserveOwn(OwnReservationInput input, CancellationToken ct) =>
        useCases.WriteOwn(RacksAudit.ReservedOwn, async (actor, tenantId, token) =>
        {
            await entitlements.Require(tenantId, input.RackId, token);
            var request = new ReservationInput(input.StartU, input.HeightU, input.FromUtc, input.UntilUtc, input.RequestKey);
            return await Reserve(input.RackId, request, actor, tenantId, token);
        }, ct);

    public Task<Result<ReservationDto>> Cancel(Guid id, CancellationToken ct) =>
        useCases.Write(Permissions.InfrastructureManage, RacksAudit.Cancelled, async (actor, token) =>
            await Cancel(Flow.Found(await repo.Reservation(id, token)), actor, token), ct);

    // The tenant filter is part of the lookup, so another tenant's reservation is indistinguishable from a missing one.
    public Task<Result<ReservationDto>> CancelOwn(Guid id, CancellationToken ct) =>
        useCases.WriteOwn(RacksAudit.CancelledOwn, async (actor, tenantId, token) =>
            await Cancel(Flow.Found(await repo.OwnReservation(id, tenantId, token)), actor, token), ct);

    private async Task<ReservationDto> Reserve(Guid rackId, ReservationInput input, Actor actor, Guid? tenantId, CancellationToken ct)
    {
        await access.VisibleRack(rackId, actor, ct, ErrorCodes.RackNotFound);
        var window = new TimeWindow(input.FromUtc, input.UntilUtc);
        var key = Text.Required(input.RequestKey, RackReservation.RequestKeyMaxLength);
        var earlier = await repo.ReservationByKey(actor.Id, key, ct);
        if (earlier is not null)
        {
            Flow.Require(
                earlier.IsSameRequest(rackId, input.StartU, input.HeightU, window, tenantId),
                ErrorCodes.IdempotencyKeyReused, "Request key already identifies another operation.");
            return earlier.Dto();
        }
        var (rack, _) = await access.OperationalRack(rackId, actor, ct);
        var range = new URange(input.StartU, input.HeightU, rack.HeightU);
        var now = clock.GetUtcNow();
        Flow.Require(
            window.UntilUtc > now && window.FromUtc >= now - StartTolerance,
            ErrorCodes.ReservationWindowInvalid, "Reservation must begin now or in the future.", ErrorKind.Validation);
        (await repo.Occupancy(rack, ct)).RequireFreeForReservation(range, window);
        var reservation = new RackReservation(rackId, range, window, actor.Id, tenantId, key);
        repo.Add(reservation);
        return reservation.Dto();
    }

    private async Task<ReservationDto> Cancel(RackReservation reservation, Actor actor, CancellationToken ct)
    {
        await access.VisibleRack(reservation.RackId, actor, ct);
        reservation.Cancel();
        return reservation.Dto();
    }
}
