namespace Pyxis.Domain.Racks;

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

    public Guid RackId { get; private set; }
    public Guid AssetId { get; private set; }
    public int StartU { get; private set; }
    public int HeightU { get; private set; }
    public decimal? WeightKg { get; private set; }
    public Guid? TenantId { get; private set; }
    public DateTimeOffset InstalledAtUtc { get; private set; }

    public int EndU => StartU + HeightU - 1;

    public bool Overlaps(URange range) => range.Overlaps(StartU, HeightU);

    public bool Occupies(int u) => StartU <= u && u <= EndU;

    public bool IsAt(Guid rackId, int startU) => RackId == rackId && StartU == startU;

    public void Move(Guid rackId, int startU, int rackHeightU)
    {
        var range = new URange(startU, HeightU, rackHeightU);
        RackId = rackId;
        StartU = range.StartU;
        Changed();
    }
}
