namespace Pyxis.Domain;

// Physical bounds shared by racks and equipment; they match the numeric(12,2) columns and the 60 U check constraints.
public static class Measures
{
    public const int MaxRackUnits = 60;
    public const decimal MaxKg = 9999999999.99m;

    public static bool IsRackUnits(int value) => value is >= 1 and <= MaxRackUnits;

    public static bool IsKg(decimal value) => value <= MaxKg && decimal.Round(value, 2) == value;
}
