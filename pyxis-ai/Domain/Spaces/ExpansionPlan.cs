namespace Pyxis.Domain.Spaces;

public sealed class ExpansionPlan : Entity
{
    private const decimal MaxAreaM2 = 100000;

    private ExpansionPlan()
    {
    }

    public ExpansionPlan(
        Guid buildingId, string roomCode, string roomName, string zoneCode, string zoneName,
        Purpose purpose, decimal areaM2, DateTimeOffset targetUtc)
    {
        Utc.Require(targetUtc);
        if (areaM2 is <= 0 or > MaxAreaM2)
            throw new RuleViolation(ErrorCodes.ExpansionInvalid, "Area must be positive and at most 100000 m².");
        BuildingId = buildingId;
        RoomCode = Text.Code(roomCode);
        RoomName = Text.Required(roomName);
        ZoneCode = Text.Code(zoneCode);
        ZoneName = Text.Required(zoneName);
        Purpose = purpose;
        AreaM2 = areaM2;
        TargetUtc = targetUtc;
    }

    public Guid BuildingId { get; private set; }
    public string RoomCode { get; private set; } = "";
    public string RoomName { get; private set; } = "";
    public string ZoneCode { get; private set; } = "";
    public string ZoneName { get; private set; } = "";
    public Purpose Purpose { get; private set; }
    public decimal AreaM2 { get; private set; }
    public DateTimeOffset TargetUtc { get; private set; }
    public ExpansionStatus Status { get; private set; }
    public Guid? AppliedRoomId { get; private set; }

    public void Approve()
    {
        if (Status == ExpansionStatus.Applied)
            throw new RuleViolation(ErrorCodes.ExpansionStateInvalid, "Applied plans are immutable.", RuleKind.Conflict);
        Status = ExpansionStatus.Approved;
        Changed();
    }

    public void Apply(Guid roomId)
    {
        if (Status != ExpansionStatus.Approved)
            throw new RuleViolation(ErrorCodes.ExpansionNotApproved, "Approve before applying.", RuleKind.Conflict);
        AppliedRoomId = roomId;
        Status = ExpansionStatus.Applied;
        Changed();
    }
}
