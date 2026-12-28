using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using Pyxis.Database.Persistence;
using Pyxis.Infrastructure.Auth;

namespace Pyxis.Integration.Tests;

public sealed class AssetAcceptanceTests : ApiFixture
{
    private static object Receive(string code = "SERVER-NEW", string? serial = " serial-001 ", string type = "Server") =>
        new
        {
            code,
            name = "Compute server",
            type,
            serialNumber = serial,
            heightU = 4,
            weightKg = 120m,
            allowedPurposes = new[] { "IT", "Mixed" }
        };

    [Test]
    public async Task ReceiveNormalizesSerialAndRejectsDuplicatesAtomically()
    {
        var asset = await Send(Admin, HttpMethod.Post, "/assets", Receive());
        Assert.That(asset.GetProperty("serialNumber").GetString(), Is.EqualTo("SERIAL-001"));
        Assert.That(asset.GetProperty("status").GetString(), Is.EqualTo("Received"));
        await Error(Admin, HttpMethod.Post, "/assets", Receive("SERVER-2", "SERIAL-001"), HttpStatusCode.Conflict, "ASSET_SERIAL_EXISTS");
        await Send(Admin, HttpMethod.Post, "/assets", Receive("NO-SERIAL-A", null));
        await Send(Admin, HttpMethod.Post, "/assets", Receive("NO-SERIAL-B", null));
    }

    [Test]
    public async Task ConcurrentReceiptWithOneSerialHasOneWinner()
    {
        using var other = Client("infra-admin");
        var responses = await Task.WhenAll(Admin.PostAsJsonAsync("/api/v1/assets", Receive("PARALLEL-A")), other.PostAsJsonAsync("/api/v1/assets", Receive("PARALLEL-B")));
        Assert.That(responses.Count(x => x.StatusCode == HttpStatusCode.OK), Is.EqualTo(1));
        Assert.That(responses.Count(x => x.StatusCode == HttpStatusCode.Conflict), Is.EqualTo(1));
        foreach (var response in responses)
            response.Dispose();
    }

    [Test]
    public async Task InstallCommissionMoveWithdrawAndDecommissionKeepHistoryAndCapacityConsistent()
    {
        var asset = await Send(Admin, HttpMethod.Post, "/assets", Receive());
        var id = Id(asset);
        await Error(Admin, HttpMethod.Put, $"/assets/{id}/status", new
        {
            status = "Operational",
            version = 1
        }, HttpStatusCode.Conflict, "ASSET_LOCATION_REQUIRED");
        await Send(Admin, HttpMethod.Post, $"/assets/{id}/install", new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            reservationId = (Guid?)null
        });
        var detail = await Send(Admin, HttpMethod.Get, $"/assets/{id}");
        asset = detail.GetProperty("asset");
        Assert.That(asset.GetProperty("status").GetString(), Is.EqualTo("Installed"));
        asset = await Send(Admin, HttpMethod.Put, $"/assets/{id}/status", new
        {
            status = "Operational",
            version = asset.GetProperty("version").GetInt64()
        });
        await Send(Admin, HttpMethod.Post, $"/assets/{id}/move", new
        {
            targetRackId = DemoIds.RackTwo,
            targetStartU = 1
        });
        detail = await Send(Admin, HttpMethod.Get, $"/assets/{id}");
        Assert.That(detail.GetProperty("location").GetProperty("rackId").GetGuid(), Is.EqualTo(DemoIds.RackTwo));
        asset = await Send(Admin, HttpMethod.Post, $"/assets/{id}/retire", new
        {
            reason = "Retired for replacement",
            version = detail.GetProperty("asset").GetProperty("version").GetInt64()
        });
        asset = await Send(Admin, HttpMethod.Post, $"/assets/{id}/decommission", new
        {
            reason = "Disposed",
            version = asset.GetProperty("version").GetInt64()
        });
        await Error(Admin, HttpMethod.Post, $"/assets/{id}/install", new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            reservationId = (Guid?)null
        }, HttpStatusCode.Conflict, "ASSET_NOT_INSTALLABLE");
        var capacity = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}/capacity");
        Assert.That(capacity.GetProperty("occupiedU").GetInt32(), Is.Zero);
        var history = await Send(Admin, HttpMethod.Get, $"/assets/{id}/history");
        Assert.That(history.GetProperty("total").GetInt32(), Is.EqualTo(6));
        Assert.That(history.GetProperty("items").EnumerateArray().All(x => x.GetProperty("actorId").GetGuid() == DemoIds.Admin), Is.True);
    }

    [Test]
    public async Task OldRackEndpointsAlsoUpdateTheRealAssetLifecycle()
    {
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = (Guid?)null
        });
        var asset = await Send(Admin, HttpMethod.Get, $"/assets/{AssetA}");
        Assert.That(asset.GetProperty("asset").GetProperty("status").GetString(), Is.EqualTo("Installed"));
    }

    [Test]
    public async Task BulkImportRollsBackEveryRowOnValidationOrUniqueFailure()
    {
        await Error(Admin, HttpMethod.Post, "/assets/import", new
        {
            rows = new[] { Receive("IMPORT-A", "DUP"), Receive("IMPORT-B", "dup") }
        }, HttpStatusCode.Conflict, "ASSET_SERIAL_EXISTS");
        var empty = await Send(Admin, HttpMethod.Get, "/assets?q=IMPORT");
        Assert.That(empty.GetProperty("total").GetInt32(), Is.Zero);
        await Send(Admin, HttpMethod.Post, "/assets", Receive("EXISTING", "KEEP"));
        await Error(Admin, HttpMethod.Post, "/assets/import", new
        {
            rows = new[] { Receive("IMPORT-A", "NEW"), Receive("IMPORT-B", "KEEP") }
        }, HttpStatusCode.Conflict, "ASSET_SERIAL_EXISTS");
        empty = await Send(Admin, HttpMethod.Get, "/assets?q=IMPORT");
        Assert.That(empty.GetProperty("total").GetInt32(), Is.Zero);
        var result = await Send(Admin, HttpMethod.Post, "/assets/import", new
        {
            rows = new[] { Receive("IMPORT-A", "A"), Receive("IMPORT-B", "B") }
        });
        Assert.That(result.GetProperty("importedCount").GetInt32(), Is.EqualTo(2));
        await Error(Admin, HttpMethod.Get, "/assets?pageSize=1001", null, HttpStatusCode.UnprocessableEntity, "PAGINATION_INVALID");
    }

    [Test]
    public async Task ComponentSlotsAreScopedAndOperationalChangesRequireMaintenance()
    {
        var asset = await Send(Admin, HttpMethod.Post, "/assets", Receive());
        var id = Id(asset);
        var component = new
        {
            slot = "GPU-01",
            name = "GPU",
            type = "Gpu",
            serialNumber = "GPU-SN",
            quantity = 1
        };
        var added = await Send(Admin, HttpMethod.Post, $"/assets/{id}/components", component);
        await Error(Admin, HttpMethod.Post, $"/assets/{id}/components", component, HttpStatusCode.Conflict, "COMPONENT_SLOT_EXISTS");
        await Send(Admin, HttpMethod.Post, $"/assets/{id}/install", new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            reservationId = (Guid?)null
        });
        await Error(Admin, HttpMethod.Delete, $"/assets/{id}/components/{Id(added)}", null, HttpStatusCode.Conflict, "ASSET_TRANSITION_INVALID");
        var detail = await Send(Admin, HttpMethod.Get, $"/assets/{id}");
        await Send(Admin, HttpMethod.Put, $"/assets/{id}/status", new
        {
            status = "Maintenance",
            version = detail.GetProperty("asset").GetProperty("version").GetInt64()
        });
        await Send(Admin, HttpMethod.Delete, $"/assets/{id}/components/{Id(added)}");
    }

    [Test]
    public async Task RmaShippingReleasesRackAndRepairReturnRequiresReinstallation()
    {
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = (Guid?)null
        });
        var rma = await Send(Admin, HttpMethod.Post, $"/assets/{AssetA}/rmas", new
        {
            reference = "RMA-101",
            reason = "Hardware fault",
            version = 2
        });
        await Error(Admin, HttpMethod.Post, $"/assets/{AssetA}/rmas", new
        {
            reference = "RMA-102",
            reason = "Duplicate",
            version = 2
        }, HttpStatusCode.Conflict, "RMA_ALREADY_OPEN");
        await Error(Admin, HttpMethod.Post, $"/rmas/{Id(rma)}/resolve", new
        {
            resolution = "Fixed",
            version = 1
        }, HttpStatusCode.Conflict, "RMA_TRANSITION_INVALID");
        await Send(Admin, HttpMethod.Post, $"/rmas/{Id(rma)}/ship", new
        {
            version = 1
        });
        var detail = await Send(Admin, HttpMethod.Get, $"/assets/{AssetA}");
        Assert.That(detail.GetProperty("asset").GetProperty("status").GetString(), Is.EqualTo("InRepair"));
        var capacity = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/occupancy");
        Assert.That(capacity.GetProperty("occupiedU").GetInt32(), Is.Zero);
        await Error(Admin, HttpMethod.Post, $"/assets/{AssetA}/install", new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            reservationId = (Guid?)null
        }, HttpStatusCode.Conflict, "ASSET_NOT_INSTALLABLE");
        await Send(Admin, HttpMethod.Post, $"/rmas/{Id(rma)}/resolve", new
        {
            resolution = "Repaired and tested",
            version = 2
        });
        detail = await Send(Admin, HttpMethod.Get, $"/assets/{AssetA}");
        Assert.That(detail.GetProperty("asset").GetProperty("status").GetString(), Is.EqualTo("Received"));
        await Send(Admin, HttpMethod.Post, $"/assets/{AssetA}/install", new
        {
            rackId = DemoIds.RackTwo,
            startU = 1,
            reservationId = (Guid?)null
        });
    }

    [Test]
    public async Task R104RequiresServerPermissionsAndRejectsTenantOwnershipSpoofing()
    {
        using var tenant = Client("tenant-b");
        using var reader = Client("operator");
        await Error(tenant, HttpMethod.Get, "/assets", null, HttpStatusCode.Forbidden, "FORBIDDEN");
        await Error(reader, HttpMethod.Post, "/assets", Receive(), HttpStatusCode.Forbidden, "FORBIDDEN");
        using var nullRow = await Admin.PostAsJsonAsync("/api/v1/assets/import", new
        {
            rows = new object?[] { null }
        });
        Assert.That((int)nullRow.StatusCode, Is.AnyOf(400, 422));
        using var spoof = await Admin.PostAsJsonAsync("/api/v1/assets", new
        {
            code = "BAD",
            name = "Bad",
            type = "Server",
            serialNumber = (string?)null,
            heightU = 4,
            weightKg = 120,
            allowedPurposes = new[] { "IT" },
            ownerTenantId = DemoIds.TenantB
        });
        Assert.That(spoof.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
    }

    [Test]
    public async Task CommissioningAndMoveRejectInactiveParentsWithoutChangingHistory()
    {
        await Send(Admin, HttpMethod.Post, $"/assets/{AssetA}/install", new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            reservationId = (Guid?)null
        });
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/deactivate", new
        {
            version = 1
        });
        var asset = (await Send(Admin, HttpMethod.Get, $"/assets/{AssetA}")).GetProperty("asset");
        await Error(Admin, HttpMethod.Put, $"/assets/{AssetA}/status", new
        {
            status = "Operational",
            version = asset.GetProperty("version").GetInt64()
        }, HttpStatusCode.Conflict, "ASSET_LOCATION_INACTIVE");
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackTwo}/deactivate", new
        {
            version = 1
        });
        await Error(Admin, HttpMethod.Post, $"/assets/{AssetA}/move", new
        {
            targetRackId = DemoIds.RackTwo,
            targetStartU = 1
        }, HttpStatusCode.Conflict, "RACK_INACTIVE");
        var history = await Send(Admin, HttpMethod.Get, $"/assets/{AssetA}/history");
        Assert.That(history.GetProperty("total").GetInt32(), Is.EqualTo(1));
    }

    [Test]
    public async Task InventoryEditsCannotChangeInstalledDimensionsOrLoseSerialUniqueness()
    {
        var asset = await Send(Admin, HttpMethod.Post, "/assets", Receive());
        var id = Id(asset);
        await Send(Admin, HttpMethod.Post, $"/assets/{id}/install", new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            reservationId = (Guid?)null
        });
        await Error(Admin, HttpMethod.Put, $"/assets/{id}", new
        {
            asset = new
            {
                code = "RENAMED",
                name = "Server",
                type = "Server",
                serialNumber = "CHANGED",
                heightU = 8,
                weightKg = 120,
                allowedPurposes = new[] { "IT" }
            },
            version = 2
        }, HttpStatusCode.Conflict, "ASSET_DIMENSIONS_LOCKED");
        var unchanged = (await Send(Admin, HttpMethod.Get, $"/assets/{id}")).GetProperty("asset");
        Assert.That(unchanged.GetProperty("code").GetString(), Is.EqualTo("SERVER-NEW"));
        var updated = await Send(Admin, HttpMethod.Put, $"/assets/{id}", new
        {
            asset = Receive("RENAMED", "SERIAL-002"),
            version = 2
        });
        Assert.That(updated.GetProperty("serialNumber").GetString(), Is.EqualTo("SERIAL-002"));
    }

    [Test]
    public async Task RetireRacingInstallHasOneConsistentLifecycleAndPhysicalLocation()
    {
        var asset = await Send(Admin, HttpMethod.Post, "/assets", Receive());
        var id = Id(asset);
        using var other = Client("infra-admin");
        var results = await Task.WhenAll(Admin.PostAsJsonAsync($"/api/v1/assets/{id}/install", new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            reservationId = (Guid?)null
        }), other.PostAsJsonAsync($"/api/v1/assets/{id}/retire", new
        {
            reason = "Withdraw",
            version = 1
        }));
        Assert.That(results.Count(x => x.StatusCode == HttpStatusCode.OK), Is.EqualTo(1));
        Assert.That(results.Count(x => x.StatusCode == HttpStatusCode.Conflict), Is.EqualTo(1));
        var detail = await Send(Admin, HttpMethod.Get, $"/assets/{id}");
        var status = detail.GetProperty("asset").GetProperty("status").GetString();
        Assert.That(detail.GetProperty("location").ValueKind == System.Text.Json.JsonValueKind.Null, Is.EqualTo(status == "Retired"));
        foreach (var response in results)
            response.Dispose();
    }

    [Test]
    public async Task UpgradePreservesExistingRackSnapshotBeforeAddingAssetForeignKey()
    {
        var database = "upgrade_" + Guid.NewGuid().ToString("N");
        await using (var connection = new Npgsql.NpgsqlConnection(Postgres.GetConnectionString()))
        {
            await connection.OpenAsync();
            await using var command = new Npgsql.NpgsqlCommand($"CREATE DATABASE {database}", connection);
            await command.ExecuteNonQueryAsync();
        }
        var builder = new Npgsql.NpgsqlConnectionStringBuilder(Postgres.GetConnectionString()) { Database = database };
        await using var db = new PyxisDbContext(new DbContextOptionsBuilder<PyxisDbContext>().UseNpgsql(builder.ConnectionString).Options);
        var migrator = db.GetService<Microsoft.EntityFrameworkCore.Migrations.IMigrator>();
        await migrator.MigrateAsync("20261013061614_InitialR1");
        var region = new Pyxis.Domain.Sites.Region("OLD", "Old region");
        var site = new Pyxis.Domain.Sites.Site("OLD", "Old site", "Campus", region.Id);
        var facility = new Pyxis.Domain.Sites.Facility(site.Id, "F", "Facility");
        var building = new Pyxis.Domain.Sites.Building(facility.Id, "B", "Building");
        var room = new Pyxis.Domain.Spaces.Room(building.Id, "R", "Room");
        var zone = new Pyxis.Domain.Spaces.Zone(room.Id, "Z", "Zone", Pyxis.Domain.Spaces.Purpose.IT);
        var rack = new Pyxis.Domain.Racks.Rack(zone.Id, "RACK", "Rack", 42, 800);
        var assetId = Guid.NewGuid();
        var placement = new Pyxis.Domain.Racks.RackPlacement(rack.Id, assetId, new(11, 4, 42), 120, DemoIds.TenantA, DateTimeOffset.UtcNow);
        db.AddRange(region, site, facility, building, room, zone, rack, placement);
        await db.SaveChangesAsync();
        await migrator.MigrateAsync();
        var migrated = await db.Assets.SingleAsync(x => x.Id == assetId);
        Assert.That(migrated.HeightU, Is.EqualTo(4));
        Assert.That(migrated.WeightKg, Is.EqualTo(120));
        Assert.That(migrated.OwnerTenantId, Is.EqualTo(DemoIds.TenantA));
        Assert.That(migrated.Status, Is.EqualTo(Pyxis.Domain.Assets.LifecycleStatus.Installed));
        Assert.That(await db.Placements.CountAsync(), Is.EqualTo(1));
        await using var upgradedFactory = new ApiFactory(builder.ConnectionString);
        using var upgraded = Client("infra-admin", upgradedFactory);
        await Error(upgraded, HttpMethod.Post, "/assets", Receive("LEGACY-" + assetId.ToString("N"), null), HttpStatusCode.Conflict, "ASSET_CODE_EXISTS");
    }

    [Test]
    public async Task MaintenanceWithoutPlacementCannotReceiveInstallSuggestions()
    {
        var asset = await Send(Admin, HttpMethod.Post, "/assets", Receive());
        await Send(Admin, HttpMethod.Post, $"/assets/{Id(asset)}/rmas", new
        {
            reference = "RMA-PENDING",
            reason = "Fault on receipt",
            version = 1
        });
        await Error(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/placement-suggestions?assetId={Id(asset)}", null, HttpStatusCode.Conflict, "ASSET_NOT_INSTALLABLE");
    }

    [Test]
    public async Task RmaHistoryIsPagedAndRejectsUnboundedRequests()
    {
        await Send(Admin, HttpMethod.Post, $"/assets/{AssetA}/rmas", new
        {
            reference = "RMA-PAGE",
            reason = "Fault",
            version = 1
        });
        var data = await Send(Admin, HttpMethod.Get, $"/assets/{AssetA}/rmas?page=1&pageSize=1");
        Assert.That(data.GetProperty("total").GetInt32(), Is.EqualTo(1));
        var empty = await Send(Admin, HttpMethod.Get, $"/assets/{AssetA}/rmas?page=2&pageSize=1");
        Assert.That(empty.GetProperty("items").GetArrayLength(), Is.Zero);
        await Error(Admin, HttpMethod.Get, $"/assets/{AssetA}/rmas?pageSize=1000", null, HttpStatusCode.UnprocessableEntity, "PAGINATION_INVALID");
    }

    [Test]
    public async Task ReviewRmaOpenRejectsStaleAssetVersionWithoutChangingHistory()
    {
        var asset = await Send(Admin, HttpMethod.Post, "/assets", Receive());
        var id = Id(asset);
        await Send(Admin, HttpMethod.Put, $"/assets/{id}", new
        {
            asset = Receive("RENAMED", "NEW-SERIAL"),
            version = 1
        });
        await Error(Admin, HttpMethod.Post, $"/assets/{id}/rmas", new
        {
            reference = "STALE-RMA",
            reason = "Fault",
            version = 1
        }, HttpStatusCode.Conflict, "VERSION_CONFLICT");
        Assert.That((await Send(Admin, HttpMethod.Get, $"/assets/{id}/rmas")).GetProperty("total").GetInt32(), Is.Zero);
        Assert.That((await Send(Admin, HttpMethod.Get, $"/assets/{id}/history")).GetProperty("total").GetInt32(), Is.EqualTo(2));
    }

    private sealed class AssetOnlyActor : Pyxis.Application.IActorContext
    {
        public Pyxis.Application.Actor Current => new(DemoIds.Admin, null,
            new HashSet<string> { "assets:read", "assets:manage" },
            new HashSet<string>(), "asset-only-review-test");
    }

    [Test]
    public async Task ReviewAssetOnlyManagerCanWithdrawOrShipUnplacedEquipment()
    {
        await using var factory = Factory.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
            services.AddScoped<Pyxis.Application.IActorContext>(_ => new AssetOnlyActor())));
        using var manager = Client("infra-admin", factory);
        var asset = await Send(manager, HttpMethod.Post, "/assets", Receive());
        await Send(manager, HttpMethod.Post, $"/assets/{Id(asset)}/retire", new
        {
            reason = "Unused",
            version = 1
        });
        var repair = await Send(manager, HttpMethod.Post, "/assets", Receive("REPAIR", "REPAIR-SN"));
        var rma = await Send(manager, HttpMethod.Post, $"/assets/{Id(repair)}/rmas", new
        {
            reference = "UNPLACED-RMA",
            reason = "Fault",
            version = 1
        });
        await Send(manager, HttpMethod.Post, $"/rmas/{Id(rma)}/ship", new
        {
            version = 1
        });
        Assert.That((await Send(manager, HttpMethod.Get, $"/assets/{Id(repair)}")).GetProperty("asset").GetProperty("status").GetString(), Is.EqualTo("InRepair"));
        await Send(Admin, HttpMethod.Post, $"/assets/{AssetA}/install", new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            reservationId = (Guid?)null
        });
        await Error(manager, HttpMethod.Post, $"/assets/{AssetA}/retire", new
        {
            reason = "Forbidden",
            version = 2
        }, HttpStatusCode.Forbidden, "FORBIDDEN");
    }

    [Test]
    public async Task RmaAcceptsMaximumLengthReasonAndResolutionAndKeepsFullHistory()
    {
        var reason = new string('r', 2000);
        var resolution = new string('s', 2000);
        var rma = await Send(Admin, HttpMethod.Post, $"/assets/{AssetA}/rmas", new
        {
            reference = "LONG-RMA",
            reason,
            version = 1
        });
        await Send(Admin, HttpMethod.Post, $"/rmas/{Id(rma)}/ship", new
        {
            version = 1
        });
        await Send(Admin, HttpMethod.Post, $"/rmas/{Id(rma)}/resolve", new
        {
            resolution,
            version = 2
        });
        var history = await Send(Admin, HttpMethod.Get, $"/assets/{AssetA}/history");
        var details = history.GetProperty("items").EnumerateArray().Select(x => x.GetProperty("detail").GetString()).ToArray();
        Assert.That(details, Does.Contain("LONG-RMA: " + reason));
        Assert.That(details, Does.Contain("LONG-RMA: " + resolution));
    }

    [Test]
    public async Task ReviewAssetOnlyReaderCannotSeeKnownPhysicalLocations()
    {
        await using var factory = Factory.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
            services.AddScoped<Pyxis.Application.IActorContext>(_ => new AssetOnlyActor())));
        using var reader = Client("infra-admin", factory);
        var unplaced = await Send(reader, HttpMethod.Get, $"/assets/{AssetA}");
        Assert.That(unplaced.GetProperty("location").ValueKind, Is.EqualTo(System.Text.Json.JsonValueKind.Null));
        await Send(Admin, HttpMethod.Post, $"/assets/{AssetA}/install", new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            reservationId = (Guid?)null
        });
        foreach (var suffix in new[] { "", "/history", "/components", "/rmas" })
            await Error(reader, HttpMethod.Get, $"/assets/{AssetA}{suffix}", null, HttpStatusCode.Forbidden, "FORBIDDEN");
        Assert.That((await Send(reader, HttpMethod.Get, "/assets")).GetProperty("total").GetInt32(), Is.EqualTo(6));
    }
}
