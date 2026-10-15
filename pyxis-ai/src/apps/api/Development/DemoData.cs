using Pyxis.Infrastructure.Auth;

namespace Pyxis.Api.Development;

// Identifiers of the seeded demo hierarchy. They are fixed so the seed is idempotent and tests can address the rows.
public static class DemoData
{
    public const int SiteCount = 2;

    public static readonly Guid RegionId = Guid.Parse("00000000-0000-0000-0000-000000000100");
    public static readonly Guid PrimarySiteId = SiteId(1);
    public static readonly Guid SecondarySiteRackId = Guid.Parse("60000000-0000-0000-0000-000000000003");
    public static readonly Guid TenantAssetId = Guid.Parse("a0000000-0000-0000-0000-000000000001");

    public static Guid SiteId(int number) => Numbered('1', number);

    public static Guid FacilityId(int number) => Numbered('2', number);

    public static Guid BuildingId(int number) => Numbered('3', number);

    public static Guid RoomId(int number) => Numbered('4', number);

    public static Guid ZoneId(int number) => Numbered('5', number);

    public static Guid MainRackId(int siteNumber) => siteNumber == 1 ? DemoIds.RackOne : SecondarySiteRackId;

    // The leading digit marks the entity kind and the tail the site number, e.g. 30000000-…-000000000002.
    private static Guid Numbered(char kind, int number) => Guid.Parse($"{kind}0000000-0000-0000-0000-{number:000000000000}");
}
