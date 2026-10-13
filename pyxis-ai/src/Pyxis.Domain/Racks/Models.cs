namespace Pyxis.Domain.Racks;

public enum ReservationStatus
{
    Confirmed, Fulfilled, Cancelled
}
public enum OwnerScope
{
    Platform, Tenant
}
public sealed class Rack : Entity
{
    private Rack()
    {
    }
    public Rack(Guid zoneId, string code, string name, int heightU, decimal? weightLimitKg)
    {
        ZoneId = zoneId;
        Validate(heightU, weightLimitKg);
        Code = Text.Code(code);
        Name = Text.Required(name);
        HeightU = heightU;
        WeightLimitKg = weightLimitKg;
    }
    public Guid ZoneId
    {
        get; private set;
    }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public int HeightU
    {
        get; private set;
    }
    public decimal? WeightLimitKg
    {
        get; private set;
    }
    public bool IsActive { get; private set; } = true;
    public void Update(string name, int heightU, decimal? weightLimitKg, long expectedVersion)
    {
        Text.Version(Version, expectedVersion);
        Validate(heightU, weightLimitKg);
        Name = Text.Required(name);
        HeightU = heightU;
        WeightLimitKg = weightLimitKg;
        Changed();
    }
    public void SetActive(bool value, long expectedVersion)
    {
        Text.Version(Version, expectedVersion);
        IsActive = value;
        Changed();
    }
    private static void Validate(int height, decimal? limit)
    {
        if (height is < 1 or > 60 || limit <= 0 || limit > 9999999999.99m || (limit.HasValue && decimal.Round(limit.Value, 2) != limit))
            throw new RuleViolation("RACK_DIMENSIONS_INVALID", "Rack height is 1–60 U; a weight limit must be positive.");
    }
}
public sealed class RackReservation : Entity
{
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
        RequestKey = Text.Required(requestKey, 100);
    }
    public Guid RackId
    {
        get; private set;
    }
    public int StartU
    {
        get; private set;
    }
    public int HeightU
    {
        get; private set;
    }
    public DateTimeOffset FromUtc
    {
        get; private set;
    }
    public DateTimeOffset UntilUtc
    {
        get; private set;
    }
    public Guid ActorId
    {
        get; private set;
    }
    public Guid? TenantId
    {
        get; private set;
    }
    public OwnerScope OwnerScope
    {
        get; private set;
    }
    public string RequestKey { get; private set; } = "";
    public ReservationStatus Status { get; private set; } = ReservationStatus.Confirmed;
    public void Cancel()
    {
        if (Status == ReservationStatus.Fulfilled)
            throw new RuleViolation("RESERVATION_FULFILLED", "Fulfilled reservations cannot be cancelled.", RuleKind.Conflict);
        if (Status != ReservationStatus.Cancelled)
        {
            Status = ReservationStatus.Cancelled;
            Changed();
        }
    }
    public void Fulfil(DateTimeOffset now)
    {
        if (Status != ReservationStatus.Confirmed || !new TimeWindow(FromUtc, UntilUtc).Contains(now))
            throw new RuleViolation("RESERVATION_NOT_CURRENT", "Reservation must be confirmed and currently valid.", RuleKind.Conflict);
        Status = ReservationStatus.Fulfilled;
        Changed();
    }
}
public sealed class RackPlacement : Entity
{
    private RackPlacement()
    {
    }
    public RackPlacement(Guid rackId, Guid assetId, URange range, decimal? weightKg, Guid? tenantId, DateTimeOffset installedAtUtc)
    {
        RackId = rackId;
        AssetId = assetId;
        StartU = range.StartU;
        HeightU = range.HeightU;
        WeightKg = weightKg;
        TenantId = tenantId;
        InstalledAtUtc = installedAtUtc;
    }
    public Guid RackId
    {
        get; private set;
    }
    public Guid AssetId
    {
        get; private set;
    }
    public int StartU
    {
        get; private set;
    }
    public int HeightU
    {
        get; private set;
    }
    public decimal? WeightKg
    {
        get; private set;
    }
    public Guid? TenantId
    {
        get; private set;
    }
    public DateTimeOffset InstalledAtUtc
    {
        get; private set;
    }
    public void Move(Guid rackId, int startU, int rackHeightU)
    {
        var range = new URange(startU, HeightU, rackHeightU);
        RackId = rackId;
        StartU = range.StartU;
        Changed();
    }
}
