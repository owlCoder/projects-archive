namespace Pyxis.Contracts;

// String values that appear in responses; clients compare against these exact spellings.
public static class DataCompleteness
{
    public const string Complete = "Complete";
    public const string Partial = "Partial";
    public const string NotAvailable = "NotAvailable";
}

public static class URowState
{
    public const string Free = "Free";
    public const string Occupied = "Occupied";
    public const string Reserved = "Reserved";
    public const string Blocked = "Blocked";
}

public static class AssetPlacementStatus
{
    public const string Installable = "Installable";
}
