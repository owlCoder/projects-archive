namespace Pyxis.Domain.Racks;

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

    public Guid ZoneId { get; private set; }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public int HeightU { get; private set; }
    public decimal? WeightLimitKg { get; private set; }
    public bool IsActive { get; private set; } = true;

    public void Update(string name, int heightU, decimal? weightLimitKg, long expectedVersion)
    {
        RequireVersion(expectedVersion);
        Validate(heightU, weightLimitKg);
        Name = Text.Required(name);
        HeightU = heightU;
        WeightLimitKg = weightLimitKg;
        Changed();
    }

    public void SetActive(bool value, long expectedVersion)
    {
        RequireVersion(expectedVersion);
        IsActive = value;
        Changed();
    }

    private static void Validate(int height, decimal? limit)
    {
        if (!Measures.IsRackUnits(height) || limit is { } kg && (kg <= 0 || !Measures.IsKg(kg)))
            throw new RuleViolation(ErrorCodes.RackDimensionsInvalid, "Rack height is 1–60 U; a weight limit must be positive.");
    }
}
