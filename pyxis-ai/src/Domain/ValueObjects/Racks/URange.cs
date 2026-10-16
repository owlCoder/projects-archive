namespace Pyxis.Domain.Racks;

// Rack units are 1-based from the bottom; a range is only constructible when it fits the rack.
public readonly record struct URange
{
    public URange(int startU, int heightU, int rackHeightU)
    {
        if (startU < 1 || heightU < 1 || startU > rackHeightU || heightU > rackHeightU - startU + 1)
            throw new RuleViolation(ErrorCodes.URangeInvalid, "U range must fit the rack; U1 is at the bottom.");
        StartU = startU;
        HeightU = heightU;
    }

    public int StartU { get; }
    public int HeightU { get; }
    public int EndU => StartU + HeightU - 1;

    public bool Overlaps(URange other) => Overlaps(other.StartU, other.HeightU);

    public bool Overlaps(int startU, int heightU) => StartU <= startU + heightU - 1 && startU <= EndU;

    public bool Contains(int u) => StartU <= u && u <= EndU;
}
