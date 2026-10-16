namespace Pyxis.Domain.Racks;

public sealed class RackReservation : Entity
{
    public const int RequestKeyMaxLength = 100;

    private RackReservation()
    {
    }

    public RackReservation(Guid rackId, URange range, TimeWindow window, Guid actorId, Guid? tenantId, string requestKey)
    {
        RackId = rackId;
        StartU = range.StartU;
        HeightU = range.HeightU;
        FromUtc = window.FromUtc;
        UntilUtc = window.UntilUtc;
        ActorId = actorId;
        TenantId = tenantId;
        OwnerScope = tenantId.HasValue ? OwnerScope.Tenant : OwnerScope.Platform;
        RequestKey = Text.Required(requestKey, RequestKeyMaxLength);
    }

    public Guid RackId { get; private set; }
    public int StartU { get; private set; }
    public int HeightU { get; private set; }
    public DateTimeOffset FromUtc { get; private set; }
    public DateTimeOffset UntilUtc { get; private set; }
    public Guid ActorId { get; private set; }
    public Guid? TenantId { get; private set; }
    public OwnerScope OwnerScope { get; private set; }
    public string RequestKey { get; private set; } = "";
    public ReservationStatus Status { get; private set; } = ReservationStatus.Confirmed;

    public bool IsConfirmed => Status == ReservationStatus.Confirmed;

    // Confirmed and not yet expired: it still claims its U range now or in the future.
    public bool IsPending(DateTimeOffset now) => IsConfirmed && UntilUtc > now;

    public TimeWindow Window() => new(FromUtc, UntilUtc);

    public bool Overlaps(URange range) => range.Overlaps(StartU, HeightU);

    // An idempotent retry must repeat the original request exactly; the same key for anything else is a conflict.
    public bool IsSameRequest(Guid rackId, int startU, int heightU, TimeWindow window, Guid? tenantId) =>
        RackId == rackId && StartU == startU && HeightU == heightU
        && FromUtc == window.FromUtc && UntilUtc == window.UntilUtc && TenantId == tenantId;

    public int EndU => StartU + HeightU - 1;

    public bool Occupies(int u) => StartU <= u && u <= EndU;

    public void Cancel()
    {
        if (Status == ReservationStatus.Fulfilled)
            throw new RuleViolation(ErrorCodes.ReservationFulfilled, "Fulfilled reservations cannot be cancelled.", RuleKind.Conflict);
        if (Status != ReservationStatus.Cancelled)
        {
            Status = ReservationStatus.Cancelled;
            Changed();
        }
    }

    public void Fulfil(DateTimeOffset now)
    {
        if (!IsConfirmed || !Window().Contains(now))
            throw new RuleViolation(ErrorCodes.ReservationNotCurrent, "Reservation must be confirmed and currently valid.", RuleKind.Conflict);
        Status = ReservationStatus.Fulfilled;
        Changed();
    }
}
