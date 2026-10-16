using Pyxis.Domain;

namespace Pyxis.Database.Persistence;

// Unique indexes that back a business rule. The database is the final arbiter under concurrency,
// so a violation is reported with the same error code the application check would have produced.
internal static class UniqueConstraints
{
    public const string RegionCode = "uq_regions_code";
    public const string SiteCode = "uq_sites_code";
    public const string FacilityCode = "uq_facilities_code";
    public const string BuildingCode = "uq_buildings_code";
    public const string RoomCode = "uq_rooms_code";
    public const string ZoneCode = "uq_zones_code";
    public const string RackCode = "uq_racks_code";
    public const string ReservationRequestKey = "uq_reservation_request_key";
    public const string AssetPlacement = "uq_asset_placement";
    public const string AssetCode = "uq_assets_code";
    public const string AssetSerial = "uq_assets_serial";
    public const string ComponentSlot = "uq_component_slot";
    public const string ComponentSerial = "uq_component_serial";
    public const string RmaReference = "uq_rma_reference";
    public const string ActiveRmaPerAsset = "uq_rma_active_asset";

    public static string ErrorCode(string? constraintName) => constraintName switch
    {
        AssetCode => ErrorCodes.AssetCodeExists,
        AssetSerial => ErrorCodes.AssetSerialExists,
        ComponentSlot => ErrorCodes.ComponentSlotExists,
        ComponentSerial => ErrorCodes.ComponentSerialExists,
        RmaReference => ErrorCodes.RmaReferenceExists,
        ActiveRmaPerAsset => ErrorCodes.RmaAlreadyOpen,
        SiteCode => ErrorCodes.SiteCodeExists,
        RegionCode => ErrorCodes.RegionCodeExists,
        AssetPlacement => ErrorCodes.AssetAlreadyInstalled,
        ReservationRequestKey => ErrorCodes.IdempotencyKeyReused,
        _ => ErrorCodes.CodeExists
    };
}
