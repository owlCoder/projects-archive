using Microsoft.EntityFrameworkCore;
using Pyxis.Application;
using Pyxis.Contracts;
using Pyxis.Database.Persistence;
using Pyxis.Domain.Sites;
using Pyxis.Domain.Spaces;
using Pyxis.Domain.Racks;
using Pyxis.Domain.Assets;
using Pyxis.Infrastructure.ExternalAssets;
using Pyxis.Infrastructure.Auth;
namespace Pyxis.Api.Development;

public static class DemoSeed
{
    public static async Task Run(IServiceProvider services)
    {
        var db = services.GetRequiredService<PyxisDbContext>();
        var work = services.GetRequiredService<IUnitOfWork>();
        var actor = new Actor(DemoIds.Admin, null, new HashSet<string>(["infrastructure:manage"]), new HashSet<string>(["InfrastructureAdmin"]), "development-seed");
        await work.Write(actor, "development.seed", async ct =>
        {
            var regionId = Guid.Parse("00000000-0000-0000-0000-000000000100");
            if (!await db.Regions.AnyAsync(x => x.Id == regionId, ct))
                db.Regions.Add(new Region("EU-SOUTH", "Južna Evropa") { Id = regionId });
            for (var i = 1; i <= 2; i++)
            {
                Guid Id(string prefix) => Guid.Parse($"{prefix}0000000-0000-0000-0000-{i:000000000000}");
                var siteId = Id("1");
                var facilityId = Id("2");
                var buildingId = Id("3");
                var roomId = Id("4");
                var zoneId = Id("5");
                if (!await db.Sites.AnyAsync(x => x.Id == siteId, ct))
                {
                    var site = new Site($"NS-0{i}", i == 1 ? "Novi Sad · Primarni centar" : "Novi Sad · Sekundarni centar", $"FTN kampus · lokacija {i}", regionId) { Id = siteId };
                    site.ChangeStatus(SiteStatus.Active, 1);
                    db.Sites.Add(site);
                }
                if (!await db.Facilities.AnyAsync(x => x.Id == facilityId, ct))
                    db.Facilities.Add(new Facility(siteId, $"F0{i}", "Data centar kompleks") { Id = facilityId });
                if (!await db.Buildings.AnyAsync(x => x.Id == buildingId, ct))
                    db.Buildings.Add(new Building(facilityId, $"B0{i}", "Operativna zgrada") { Id = buildingId });
                if (!await db.Rooms.AnyAsync(x => x.Id == roomId, ct))
                    db.Rooms.Add(new Room(buildingId, $"R0{i}", "Serverska prostorija") { Id = roomId });
                if (!await db.Zones.AnyAsync(x => x.Id == zoneId, ct))
                {
                    var zone = new Zone(roomId, "Z-IT", "IT oprema", Purpose.IT) { Id = zoneId };
                    zone.Update(zone.Name, Purpose.IT, "Standard", new(18, 26, 35, 60), 1);
                    zone.SetAisle(Aisle.Cold, zone.Version);
                    db.Zones.Add(zone);
                }
                var rackId = i == 1 ? DemoIds.RackOne : Guid.Parse("60000000-0000-0000-0000-000000000003");
                if (!await db.Racks.AnyAsync(x => x.Id == rackId, ct))
                    db.Racks.Add(new Rack(zoneId, $"RACK-{i}", "Rack 42U", 42, 800) { Id = rackId });
                if (i == 1 && !await db.Racks.AnyAsync(x => x.Id == DemoIds.RackTwo, ct))
                    db.Racks.Add(new Rack(zoneId, "RACK-2", "Rezervni rack", 42, 800) { Id = DemoIds.RackTwo });
            }
            foreach (var fixture in DemoAssetCatalog.Catalog)
            {
                if (await db.Assets.AnyAsync(x => x.Id == fixture.AssetId, ct))
                    continue;
                var asset = new Asset("DEMO-" + fixture.AssetId.ToString("N")[^4..], fixture.Name,
                    fixture.HeightU == 1 ? AssetType.NetworkDevice : AssetType.Server, null, fixture.HeightU,
                    fixture.WeightKg, string.Join(',', fixture.AllowedZonePurposes), DateTimeOffset.UtcNow, fixture.OwnerTenantId)
                {
                    Id = fixture.AssetId
                };
                if (fixture.LifecycleStatus == "Decommissioned")
                {
                    asset.Retire(asset.Version);
                    asset.Decommission(asset.Version);
                }
                db.Assets.Add(asset);
            }
            return new RegionDto(regionId, "EU-SOUTH", "Južna Evropa");
        }, CancellationToken.None);
    }
}
