namespace Pyxis.Domain.Racks;

public readonly record struct RackLoad(int StartU, int HeightU, decimal WeightKg)
{
    public decimal CentreU => StartU + (HeightU - 1) / 2m;
}
