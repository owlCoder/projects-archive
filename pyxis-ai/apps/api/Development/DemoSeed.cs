using Microsoft.EntityFrameworkCore;
using Pyxis.Application;
using Pyxis.Application.Auditing;
using Pyxis.Contracts;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Assets;
using Pyxis.Domain.Racks;
using Pyxis.Domain.Security;
using Pyxis.Domain.Sites;
using Pyxis.Domain.Spaces;
using Pyxis.Infrastructure.Auth;
using Pyxis.Infrastructure.ExternalAssets;

namespace Pyxis.Api.Development;

// Idempotent reference data for local development and tests: every row is inserted only when its fixed id is missing.
public static class DemoSeed
{
    private const string RegionCode = "EU-SOUTH";
    private const string RegionName = "Južna Evropa";
    private const int RackHeightU = 42;
    private const decimal RackWeightLimitKg = 800;
    private static readonly AuditAction Seeded = AuditAction.Platform("development.seed");

    public static async Task Run(IServiceProvider services)
    {
        var db = services.GetRequiredService<PyxisDbContext>();
        var work = services.GetRequiredService<IUnitOfWork>();
        var actor = new Actor(
            DemoIds.Admin, null, new HashSet<string>([Permissions.InfrastructureManage]),
            new HashSet<string>([Roles.InfrastructureAdmin]), "development-seed");
        await work.Write(actor, Seeded, async ct =>
        {
            await AddRegion(db, ct);
            for (var site = 1; site <= DemoData.SiteCount; site++)
                await AddSiteHierarchy(db, site, ct);
            await AddAssets(db, ct);
            return new RegionDto(DemoData.RegionId, RegionCode, RegionName);
        }, CancellationToken.None);
    }

    private static async Task AddRegion(PyxisDbContext db, CancellationToken ct)
    {
        if (!await db.Regions.AnyAsync(x => x.Id == DemoData.RegionId, ct))
            db.Regions.Add(new Region(RegionCode, RegionName) { Id = DemoData.RegionId });
    }

    private static async Task AddSiteHierarchy(PyxisDbContext db, int number, CancellationToken ct)
    {
        var siteId = DemoData.SiteId(number);
        var facilityId = DemoData.FacilityId(number);
        var buildingId = DemoData.BuildingId(number);
        var roomId = DemoData.RoomId(number);
        var zoneId = DemoData.ZoneId(number);
        var rackId = DemoData.MainRackId(number);

        if (!await db.Sites.AnyAsync(x => x.Id == siteId, ct))
        {
            var name = number == 1 ? "Novi Sad · Primarni centar" : "Novi Sad · Sekundarni centar";
            var site = new Site($"NS-0{number}", name, $"FTN kampus · lokacija {number}", DemoData.RegionId) { Id = siteId };
            site.ChangeStatus(SiteStatus.Active, site.Version);
            db.Sites.Add(site);
        }
        if (!await db.Facilities.AnyAsync(x => x.Id == facilityId, ct))
            db.Facilities.Add(new Facility(siteId, $"F0{number}", "Data centar kompleks") { Id = facilityId });
        if (!await db.Buildings.AnyAsync(x => x.Id == buildingId, ct))
            db.Buildings.Add(new Building(facilityId, $"B0{number}", "Operativna zgrada") { Id = buildingId });
        if (!await db.Rooms.AnyAsync(x => x.Id == roomId, ct))
            db.Rooms.Add(new Room(buildingId, $"R0{number}", "Serverska prostorija") { Id = roomId });
        if (!await db.Zones.AnyAsync(x => x.Id == zoneId, ct))
        {
            var zone = new Zone(roomId, "Z-IT", "IT oprema", Purpose.IT) { Id = zoneId };
            zone.Update(zone.Name, Purpose.IT, Zone.DefaultEnvironmentalClass, new(18, 26, 35, 60), zone.Version);
            zone.SetAisle(Aisle.Cold, zone.Version);
            db.Zones.Add(zone);
        }
        if (!await db.Racks.AnyAsync(x => x.Id == rackId, ct))
            db.Racks.Add(new Rack(zoneId, $"RACK-{number}", "Rack 42U", RackHeightU, RackWeightLimitKg) { Id = rackId });
        // The primary site gets a second rack so a move between racks can be demonstrated.
        if (number == 1 && !await db.Racks.AnyAsync(x => x.Id == DemoIds.RackTwo, ct))
            db.Racks.Add(new Rack(zoneId, "RACK-2", "Rezervni rack", RackHeightU, RackWeightLimitKg) { Id = DemoIds.RackTwo });
    }

    private static async Task AddAssets(PyxisDbContext db, CancellationToken ct)
    {
        foreach (var fixture in DemoAssetCatalog.Catalog)
        {
            if (await db.Assets.AnyAsync(x => x.Id == fixture.AssetId, ct))
                continue;
            var type = fixture.HeightU == 1 ? AssetType.NetworkDevice : AssetType.Server;
            var asset = new Asset(
                "DEMO-" + fixture.AssetId.ToString("N")[^4..], fixture.Name, type, null, fixture.HeightU, fixture.WeightKg,
                Asset.JoinPurposes(fixture.AllowedZonePurposes), DateTimeOffset.UtcNow, fixture.OwnerTenantId)
            {
                Id = fixture.AssetId
            };
            if (fixture.LifecycleStatus == nameof(LifecycleStatus.Decommissioned))
            {
                asset.Retire(asset.Version);
                asset.Decommission(asset.Version);
            }
            db.Assets.Add(asset);
        }
    }
}
