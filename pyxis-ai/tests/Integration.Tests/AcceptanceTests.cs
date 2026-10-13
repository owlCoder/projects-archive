using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using NUnit.Framework;
using Pyxis.Application;
using Pyxis.Application.Auditing;
using Pyxis.Api.Development;
using Pyxis.Database.Persistence;
using Pyxis.Infrastructure.Auth;
using Pyxis.Infrastructure.ExternalAssets;

namespace Pyxis.Integration.Tests;

public sealed class AcceptanceTests : ApiFixture
{
    [Test]
    public async Task CleanMigrationAndIdempotentSeedPreserveTheSameHierarchy()
    {
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<PyxisDbContext>();
        await DemoSeed.Run(scope.ServiceProvider);
        Assert.That(await db.Sites.CountAsync(), Is.EqualTo(2));
        Assert.That(await db.Racks.CountAsync(), Is.EqualTo(3));
        Assert.That(await db.Database.GetAppliedMigrationsAsync(), Is.EquivalentTo(db.Database.GetMigrations()));
        Assert.That(await db.Database.GetPendingMigrationsAsync(), Is.Empty);
    }

    [Test]
    public async Task ThreeSprintDemoUsesApplicationPoliciesAndIsIdempotent()
    {
        using var scope = Factory.Services.CreateScope();
        await DemoScenario.Run(scope.ServiceProvider);
        await DemoScenario.Run(scope.ServiceProvider);
        var db = scope.ServiceProvider.GetRequiredService<PyxisDbContext>();
        Assert.That(await db.Placements.CountAsync(), Is.EqualTo(1));
        Assert.That(await db.Reservations.CountAsync(), Is.EqualTo(1));
        Assert.That(await db.ContinuityPlans.CountAsync(), Is.EqualTo(1));
        Assert.That(await db.Responsibles.CountAsync(), Is.EqualTo(1));
    }

    [TestCase("/sites")]
    [TestCase("/sites/10000000-0000-0000-0000-000000000001/capacity")]
    [TestCase("/rooms/40000000-0000-0000-0000-000000000001/zones")]
    [TestCase("/zones/50000000-0000-0000-0000-000000000001/inventory")]
    [TestCase("/racks/60000000-0000-0000-0000-000000000001/layout")]
    public async Task TenantCannotReadAdministrativeInventory(string path)
    {
        using var tenant = Client("tenant-b");
        tenant.DefaultRequestHeaders.Add("X-Tenant-Id", DemoIds.TenantA.ToString());
        tenant.DefaultRequestHeaders.Add("Role", "InfrastructureAdmin");
        await Error(tenant, HttpMethod.Get, path, null, HttpStatusCode.Forbidden, "FORBIDDEN");
    }

    [Test]
    public async Task AnonymousAccessIsRejectedAndReadOnlyWriteIsDenied()
    {
        using var anonymous = Client(null);
        using var response = await anonymous.GetAsync("/api/v1/sites");
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
        using var reader = Client("operator");
        await Error(reader, HttpMethod.Post, "/regions", new
        {
            code = "X",
            name = "Region"
        }, HttpStatusCode.Forbidden, "FORBIDDEN");
    }

    [Test]
    public async Task R101SiteCodesAreNormalizedAndConcurrentDuplicatesHaveOneWinner()
    {
        var regions = await Send(Admin, HttpMethod.Get, "/regions");
        var region = Id(regions[0]);
        var body = new
        {
            code = " test-site ",
            name = "Test",
            address = "Campus",
            regionId = region,
            version = 1
        };
        using var other = Client("infra-admin");
        var first = Admin.PostAsJsonAsync("/api/v1/sites", body);
        var second = other.PostAsJsonAsync("/api/v1/sites", body);
        var responses = await Task.WhenAll(first, second);
        Assert.That(responses.Count(x => x.StatusCode == HttpStatusCode.OK), Is.EqualTo(1));
        Assert.That(responses.Count(x => x.StatusCode == HttpStatusCode.Conflict), Is.EqualTo(1));
        var list = await Send(Admin, HttpMethod.Get, "/sites");
        Assert.That(list.GetProperty("items").EnumerateArray().Count(x => x.GetProperty("code").GetString() == "TEST-SITE"), Is.EqualTo(1));
    }

    [Test]
    public async Task R101StatusesAndHardDeleteKeepResourceHistory()
    {
        var site = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}");
        await Send(Admin, HttpMethod.Post, $"/sites/{SiteId}/close", new
        {
            version = site.GetProperty("version").GetInt64()
        });
        await Error(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(), HttpStatusCode.Conflict, "SITE_CLOSED");
        await Error(Admin, HttpMethod.Delete, $"/sites/{SiteId}", null, HttpStatusCode.Conflict, "SITE_HAS_RESOURCES");
        var layout = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/layout");
        Assert.That(layout.GetProperty("rack").GetProperty("id").GetGuid(), Is.EqualTo(DemoIds.RackOne));
    }

    [Test]
    public async Task R101RegionFiltersCriticalityAndPlanHistoryHaveServerPolicies()
    {
        var region = await Send(Admin, HttpMethod.Post, "/regions", new
        {
            code = "EU-WEST",
            name = "Western Europe"
        });
        await Error(Admin, HttpMethod.Post, "/regions", new
        {
            code = " eu-west ",
            name = "Other"
        }, HttpStatusCode.Conflict, "REGION_CODE_EXISTS");
        var site = await Send(Admin, HttpMethod.Post, "/sites", new
        {
            code = "WEST-1",
            name = "West",
            address = "West campus",
            regionId = Id(region),
            version = 1
        });
        var changed = await Send(Admin, HttpMethod.Put, $"/sites/{Id(site)}/criticality", new
        {
            criticality = "Critical",
            version = 1
        });
        Assert.That(changed.GetProperty("criticality").GetString(), Is.EqualTo("Critical"));
        await Error(Admin, HttpMethod.Put, $"/sites/{Id(site)}/criticality", new
        {
            criticality = "Unknown",
            version = 2
        }, HttpStatusCode.UnprocessableEntity, "CRITICALITY_INVALID");
        await Error(Admin, HttpMethod.Put, $"/sites/{Id(site)}/criticality", new
        {
            criticality = "Low",
            version = 1
        }, HttpStatusCode.Conflict, "VERSION_CONFLICT");
        var filtered = await Send(Admin, HttpMethod.Get, "/sites?regionCode=EU-WEST");
        Assert.That(filtered.GetProperty("total").GetInt32(), Is.EqualTo(1));
        await Error(Admin, HttpMethod.Delete, $"/regions/{Id(region)}", null, HttpStatusCode.Conflict, "REGION_IN_USE");
        var body = new
        {
            summary = "Continuity",
            recoveryContacts = "ops@pyxis.test",
            procedure = "1. Restore",
            reviewedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-1)
        };
        var plan = await Send(Admin, HttpMethod.Post, $"/sites/{Id(site)}/continuity-plans", body);
        await Send(Admin, HttpMethod.Put, $"/sites/{Id(site)}/continuity-plans/{Id(plan)}", body);
        var history = await Send(Admin, HttpMethod.Get, $"/sites/{Id(site)}/continuity-plans");
        Assert.That(history.GetArrayLength(), Is.EqualTo(2));
        Assert.That(history[0].GetProperty("revision").GetInt32(), Is.EqualTo(2));
        using var reader = Client("operator");
        await Error(reader, HttpMethod.Get, $"/sites/{Id(site)}/continuity-plans", null, HttpStatusCode.Forbidden, "FORBIDDEN");
    }

    [Test]
    public async Task R101ResponsibleRefsValidateIdentityBeforeReplacingTheList()
    {
        await Send(Admin, HttpMethod.Put, $"/sites/{SiteId}/responsibles", new[] { new { identityRef = DemoIds.Admin, function = "Operations" } });
        await Error(Admin, HttpMethod.Put, $"/sites/{SiteId}/responsibles", new[] { new { identityRef = Guid.NewGuid(), function = "Unknown" } }, HttpStatusCode.NotFound, "IDENTITY_NOT_FOUND");
        var list = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}/responsibles");
        Assert.That(list.GetArrayLength(), Is.EqualTo(1));
    }

    [Test]
    public async Task R101UnavailableCapacityReturnsNullInsteadOfZero()
    {
        await using var other = new ApiFactory(Postgres.GetConnectionString(), settings: new Dictionary<string, string?> { ["Integrations:CapacityEnabled"] = "false" });
        using var client = Client("infra-admin", other);
        var data = await Send(client, HttpMethod.Get, $"/sites/{SiteId}/capacity");
        Assert.That(data.GetProperty("dataCompleteness").GetString(), Is.EqualTo("NotAvailable"));
        Assert.That(data.GetProperty("availableU").ValueKind, Is.EqualTo(JsonValueKind.Null));
    }

    [Test]
    public async Task R102HierarchyUniqueCodesAndInactiveParentsAreEnforced()
    {
        await Error(Admin, HttpMethod.Post, $"/buildings/{Guid.NewGuid()}/rooms", new
        {
            code = "R",
            name = "Room",
            version = 1
        }, HttpStatusCode.NotFound, "BUILDING_NOT_FOUND");
        await Send(Admin, HttpMethod.Post, $"/rooms/{RoomId}/zones", new
        {
            code = "TEST",
            name = "Zone",
            purpose = "IT"
        });
        await Error(Admin, HttpMethod.Post, $"/rooms/{RoomId}/zones", new
        {
            code = " test ",
            name = "Duplicate",
            purpose = "IT"
        }, HttpStatusCode.Conflict, "CODE_EXISTS");
        await Send(Admin, HttpMethod.Post, $"/rooms/{RoomId}/deactivate", new
        {
            version = 1
        });
        await Error(Admin, HttpMethod.Post, $"/zones/{ZoneId}/racks", new
        {
            code = "X",
            name = "Rack",
            heightU = 42,
            weightLimitKg = 800,
            version = 1
        }, HttpStatusCode.Conflict, "ROOM_INACTIVE");
    }

    private async Task<JsonElement> UpdateZone(string purpose, decimal? humidityMin = 35, decimal? humidityMax = 60, HttpStatusCode expected = HttpStatusCode.OK)
    {
        var zone = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}");
        return await Send(Admin, HttpMethod.Put, $"/zones/{ZoneId}", new
        {
            name = "IT zone",
            purpose,
            environmentalClass = "Standard",
            temperatureMinC = 18,
            temperatureMaxC = 26,
            humidityMinPct = humidityMin,
            humidityMaxPct = humidityMax,
            version = zone.GetProperty("version").GetInt64()
        }, expected);
    }

    [Test]
    public async Task R102EnvironmentPurposeAndUnavailableAssetPortFailWithoutMutating()
    {
        var invalid = await UpdateZone("IT", 70, 60, HttpStatusCode.UnprocessableEntity);
        Assert.That(invalid.GetProperty("errorCode").GetString(), Is.EqualTo("ZONE_ENVIRONMENT_INVALID"));
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = (Guid?)null
        });
        var incompatible = await UpdateZone("Utilities", expected: HttpStatusCode.Conflict);
        Assert.That(incompatible.GetProperty("errorCode").GetString(), Is.EqualTo("ZONE_PURPOSE_INCOMPATIBLE"));
        Factory.Services.GetRequiredService<DemoAssetCatalog>().IsAvailable = false;
        var unavailable = await UpdateZone("Network", expected: HttpStatusCode.ServiceUnavailable);
        Assert.That(unavailable.GetProperty("errorCode").GetString(), Is.EqualTo("INVENTORY_UNAVAILABLE"));
        var after = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}");
        Assert.That(after.GetProperty("purpose").GetString(), Is.EqualTo("IT"));
    }

    [Test]
    public async Task R102AislesAndControlledZonesRejectForgedRoleHeaders()
    {
        var zone = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}");
        zone = await Send(Admin, HttpMethod.Put, $"/zones/{ZoneId}/aisle-labels", new
        {
            aisle = "Hot",
            version = zone.GetProperty("version").GetInt64()
        });
        Assert.That(zone.GetProperty("aisle").GetString(), Is.EqualTo("Hot"));
        await Send(Admin, HttpMethod.Put, $"/zones/{ZoneId}/access-policy", new
        {
            accessClass = "Controlled",
            allowedRoles = "InfrastructureAdmin",
            version = zone.GetProperty("version").GetInt64()
        });
        using var tech = Client("technician");
        tech.DefaultRequestHeaders.Add("Role", "InfrastructureAdmin");
        await Error(tech, HttpMethod.Get, $"/zones/{ZoneId}", null, HttpStatusCode.Forbidden, "FORBIDDEN");
        await Error(tech, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(), HttpStatusCode.Forbidden, "FORBIDDEN");
    }

    [Test]
    public async Task R102ExpansionApplyIsAtomicIdempotentAndDraftDoesNotAddCapacity()
    {
        var before = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}/capacity");
        var plan = await Send(Admin, HttpMethod.Post, $"/buildings/{BuildingId}/expansion-plans", new
        {
            roomCode = "PLANNED",
            roomName = "Planned room",
            zoneCode = "Z-NEW",
            zoneName = "New zone",
            purpose = "IT",
            areaM2 = 100,
            targetUtc = DateTimeOffset.UtcNow.AddDays(7)
        });
        var draftCapacity = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}/capacity");
        Assert.That(draftCapacity.GetProperty("totalRackU").GetInt32(), Is.EqualTo(before.GetProperty("totalRackU").GetInt32()));
        await Error(Admin, HttpMethod.Post, $"/expansion-plans/{Id(plan)}/apply", null, HttpStatusCode.Conflict, "EXPANSION_NOT_APPROVED");
        await Send(Admin, HttpMethod.Post, $"/expansion-plans/{Id(plan)}/approve");
        var applied = await Send(Admin, HttpMethod.Post, $"/expansion-plans/{Id(plan)}/apply");
        var retry = await Send(Admin, HttpMethod.Post, $"/expansion-plans/{Id(plan)}/apply");
        Assert.That(retry.GetProperty("appliedRoomId").GetGuid(), Is.EqualTo(applied.GetProperty("appliedRoomId").GetGuid()));
        var rooms = await Send(Admin, HttpMethod.Get, $"/buildings/{BuildingId}/rooms");
        Assert.That(rooms.GetArrayLength(), Is.EqualTo(2));
    }

    [Test]
    public async Task R103ConcurrentUClaimsHaveExactlyOneWinnerAndRetryIsIdempotent()
    {
        using var other = Client("infra-admin");
        var responses = await Task.WhenAll(Admin.PostAsJsonAsync($"/api/v1/racks/{DemoIds.RackOne}/reservations", Window()), other.PostAsJsonAsync($"/api/v1/racks/{DemoIds.RackOne}/reservations", Window()));
        Assert.That(responses.Count(x => x.StatusCode == HttpStatusCode.OK), Is.EqualTo(1));
        Assert.That(responses.Count(x => x.StatusCode == HttpStatusCode.Conflict), Is.EqualTo(1));
        var same = Window(21, 4, key: Guid.NewGuid().ToString());
        var first = await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", same);
        var second = await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", same);
        Assert.That(Id(second), Is.EqualTo(Id(first)));
    }

    [Test]
    public async Task R103HalfOpenFutureWindowsAndInstalledPositionsAreDistinct()
    {
        var at = DateTimeOffset.UtcNow.AddDays(1);
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(from: at, until: at.AddHours(1)));
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(from: at.AddHours(1), until: at.AddHours(2)));
        await Error(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(from: at.AddMinutes(30), until: at.AddHours(2)), HttpStatusCode.Conflict, "RESERVATION_CONFLICT");
        var current = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/layout");
        Assert.That(current.GetProperty("capacity").GetProperty("reservedU").GetInt32(), Is.EqualTo(0));
        await Error(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = (Guid?)null
        }, HttpStatusCode.Conflict, "RESERVATION_CONFLICT");
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = AssetA,
            startU = 1,
            reservationId = (Guid?)null
        });
        await Error(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(1, 4, from: at, until: at.AddHours(1)), HttpStatusCode.Conflict, "RACK_POSITION_OCCUPIED");
    }

    [Test]
    public async Task R103InstallFulfilMoveLayoutAndSiteCapacityWorkEndToEnd()
    {
        var reservation = await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window());
        var placement = await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = Id(reservation)
        });
        var layout = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/layout");
        Assert.That(layout.GetProperty("capacity").GetProperty("occupiedU").GetInt32(), Is.EqualTo(4));
        Assert.That(layout.GetProperty("capacity").GetProperty("reservedU").GetInt32(), Is.EqualTo(0));
        Assert.That(layout.GetProperty("rows")[0].GetProperty("u").GetInt32(), Is.EqualTo(42));
        Assert.That(layout.GetProperty("rows")[41].GetProperty("u").GetInt32(), Is.EqualTo(1));
        await Send(Admin, HttpMethod.Post, $"/rack-placements/{Id(placement)}/move", new
        {
            targetRackId = DemoIds.RackTwo,
            targetStartU = 5
        });
        var target = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackTwo}/layout");
        Assert.That(target.GetProperty("capacity").GetProperty("occupiedU").GetInt32(), Is.EqualTo(4));
        var source = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/layout");
        Assert.That(source.GetProperty("capacity").GetProperty("occupiedU").GetInt32(), Is.EqualTo(0));
        var capacity = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}/capacity");
        Assert.That(capacity.GetProperty("totalRackU").GetInt32(), Is.EqualTo(84));
        Assert.That(capacity.GetProperty("occupiedU").GetInt32(), Is.EqualTo(4));
    }

    [Test]
    public async Task R103FailedMoveAndWeightViolationLeaveTheSourceAndReservationUntouched()
    {
        var placement = await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = (Guid?)null
        });
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackTwo}/deactivate", new
        {
            version = 1
        });
        await Error(Admin, HttpMethod.Post, $"/rack-placements/{Id(placement)}/move", new
        {
            targetRackId = DemoIds.RackTwo,
            targetStartU = 5
        }, HttpStatusCode.Conflict, "RACK_INACTIVE");
        await Error(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = Guid.Parse("a0000000-0000-0000-0000-000000000006"),
            startU = 1,
            reservationId = (Guid?)null
        }, HttpStatusCode.Conflict, "WEIGHT_LIMIT_EXCEEDED");
        var current = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/layout");
        Assert.That(current.GetProperty("placements").GetArrayLength(), Is.EqualTo(1));
        Assert.That(current.GetProperty("placements")[0].GetProperty("startU").GetInt32(), Is.EqualTo(11));
    }

    [Test]
    public async Task R103ConcurrentInstallOfOneAssetInTwoRacksHasOnePhysicalLocation()
    {
        using var other = Client("infra-admin");
        var body = new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = (Guid?)null
        };
        var responses = await Task.WhenAll(Admin.PostAsJsonAsync($"/api/v1/racks/{DemoIds.RackOne}/placements", body), other.PostAsJsonAsync($"/api/v1/racks/{DemoIds.RackTwo}/placements", body));
        Assert.That(responses.Count(x => x.StatusCode == HttpStatusCode.OK), Is.EqualTo(1));
        Assert.That(responses.Count(x => x.StatusCode == HttpStatusCode.Conflict), Is.EqualTo(1));
        using var scope = Factory.Services.CreateScope();
        Assert.That(await scope.ServiceProvider.GetRequiredService<PyxisDbContext>().Placements.CountAsync(), Is.EqualTo(1));
    }

    [Test]
    public async Task R103SuggestionsExcludeFutureReservedPositionsAndUnknownMass()
    {
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(1, 4, from: DateTimeOffset.UtcNow.AddDays(1), until: DateTimeOffset.UtcNow.AddDays(2)));
        var suggestions = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/placement-suggestions?assetId={AssetA}");
        Assert.That(suggestions[0].GetProperty("startU").GetInt32(), Is.EqualTo(5));
        await Error(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/placement-suggestions?assetId=a0000000-0000-0000-0000-000000000005", null, HttpStatusCode.UnprocessableEntity, "ASSET_WEIGHT_UNKNOWN");
    }

    [Test]
    public async Task TenantBDoesNotGetListCancelFulfilOrMoveTenantAData()
    {
        using var a = Client("tenant-a");
        using var b = Client("tenant-b");
        a.DefaultRequestHeaders.Add("X-Tenant-Id", DemoIds.TenantB.ToString());
        var body = new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            heightU = 4,
            fromUtc = DateTimeOffset.UtcNow.AddSeconds(-1),
            untilUtc = DateTimeOffset.UtcNow.AddHours(1),
            requestKey = Guid.NewGuid().ToString()
        };
        var own = await Send(a, HttpMethod.Post, "/my/rack-reservations", body);
        Assert.That(own.GetProperty("tenantId").GetGuid(), Is.EqualTo(DemoIds.TenantA));
        foreach (var path in new[] { $"/my/rack-reservations/{Id(own)}", $"/my/rack-reservations/{Id(own)}/cancel", $"/my/rack-reservations/{Id(own)}/fulfil" })
            await Error(b, path.EndsWith("cancel") || path.EndsWith("fulfil") ? HttpMethod.Post : HttpMethod.Get, path, path.EndsWith("fulfil") ? new
            {
                assetId = AssetB
            } : null, HttpStatusCode.NotFound, "RESOURCE_NOT_FOUND");
        var list = await Send(b, HttpMethod.Get, $"/my/rack-reservations?tenantId={DemoIds.TenantA}");
        Assert.That(list.GetProperty("total").GetInt32(), Is.EqualTo(0));
        var placement = await Send(a, HttpMethod.Post, $"/my/rack-reservations/{Id(own)}/fulfil", new
        {
            assetId = AssetA
        });
        await Error(b, HttpMethod.Post, $"/my/rack-placements/{Id(placement)}/move", new
        {
            targetRackId = DemoIds.RackTwo,
            targetStartU = 11
        }, HttpStatusCode.NotFound, "RESOURCE_NOT_FOUND");
    }

    [Test]
    public async Task UnavailableAssetsAndAuditFailureDoNotLeavePartialWrites()
    {
        Factory.Services.GetRequiredService<DemoAssetCatalog>().IsAvailable = false;
        await Error(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = (Guid?)null
        }, HttpStatusCode.ServiceUnavailable, "ASSET_LOOKUP_UNAVAILABLE");
        await using var broken = Factory.WithWebHostBuilder(builder => builder.ConfigureServices(services => { services.RemoveAll<IAuditSink>(); services.AddScoped<IAuditSink, FailingAudit>(); }));
        using var client = Client("infra-admin", broken);
        await Error(client, HttpMethod.Post, "/regions", new
        {
            code = "NO-AUDIT",
            name = "Must rollback"
        }, HttpStatusCode.ServiceUnavailable, "AUDIT_UNAVAILABLE");
        var regions = await Send(Admin, HttpMethod.Get, "/regions");
        Assert.That(regions.EnumerateArray().Any(x => x.GetProperty("code").GetString() == "NO-AUDIT"), Is.False);
    }

    [Test]
    public async Task InvalidParentTenantBodyAndPagingAreRejectedAtTheBoundary()
    {
        using var tenant = Client("tenant-a");
        using var response = await tenant.PostAsJsonAsync("/api/v1/my/rack-reservations", new
        {
            rackId = DemoIds.RackOne,
            startU = 1,
            heightU = 1,
            fromUtc = DateTimeOffset.UtcNow,
            untilUtc = DateTimeOffset.UtcNow.AddHours(1),
            requestKey = "spoof",
            tenantId = DemoIds.TenantB
        });
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        await Error(Admin, HttpMethod.Get, "/sites?pageSize=1000000", null, HttpStatusCode.UnprocessableEntity, "PAGINATION_INVALID");
        var document = await Send(Admin, HttpMethod.Get, "/api/health");
        Assert.That(document.GetProperty("db").GetString(), Is.EqualTo("ok"));
    }

    [Test]
    public async Task InventoryPagingReturnsOnlyTheRequestedRacksAndTheirPlacements()
    {
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackTwo}/placements", new
        {
            assetId = AssetA,
            startU = 1,
            reservationId = (Guid?)null
        });
        var first = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}/inventory?page=1&pageSize=1");
        Assert.That(first.GetProperty("totalRacks").GetInt32(), Is.EqualTo(2));
        Assert.That(first.GetProperty("racks").GetArrayLength(), Is.EqualTo(1));
        Assert.That(first.GetProperty("placements").GetArrayLength(), Is.EqualTo(0));
        var second = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}/inventory?page=2&pageSize=1");
        Assert.That(second.GetProperty("placements").GetArrayLength(), Is.EqualTo(1));
        await Error(Admin, HttpMethod.Get, $"/zones/{ZoneId}/inventory?pageSize=1000", null, HttpStatusCode.UnprocessableEntity, "PAGINATION_INVALID");
    }

    [Test]
    public async Task InactiveZoneKeepsAisleVisibleButRejectsPlacement()
    {
        var zone = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}");
        await Send(Admin, HttpMethod.Post, $"/zones/{ZoneId}/deactivate", new
        {
            version = zone.GetProperty("version").GetInt64()
        });
        var after = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}");
        Assert.That(after.GetProperty("aisle").GetString(), Is.EqualTo("Cold"));
        await Error(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = (Guid?)null
        }, HttpStatusCode.Conflict, "ZONE_INACTIVE");
    }

    [Test]
    public async Task SuggestionsFailWhenExistingPlacementMassIsUnknown()
    {
        await Send(Admin, HttpMethod.Put, $"/racks/{DemoIds.RackOne}", new
        {
            code = "RACK-1",
            name = "Rack",
            heightU = 42,
            weightLimitKg = (decimal?)null,
            version = 1
        });
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = Guid.Parse("a0000000-0000-0000-0000-000000000005"),
            startU = 20,
            reservationId = (Guid?)null
        });
        await Error(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/placement-suggestions?assetId={AssetA}", null, HttpStatusCode.ServiceUnavailable, "PLACEMENT_WEIGHT_UNKNOWN");
    }

    [Test]
    public async Task SiteClosureWaitsForTheSameLockAsAdmissionAndIsRecheckedAfterWaiting()
    {
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<PyxisDbContext>();
        await using var blocker = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(2026101301)");
        using var closeClient = Client("infra-admin");
        using var reserveClient = Client("infra-admin");
        var site = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}");
        var close = closeClient.PostAsJsonAsync($"/api/v1/sites/{SiteId}/close", new
        {
            version = site.GetProperty("version").GetInt64()
        });
        await WaitForBlockedWriter(db, 1);
        var reserve = reserveClient.PostAsJsonAsync($"/api/v1/racks/{DemoIds.RackOne}/reservations", Window());
        await WaitForBlockedWriter(db, 2);
        await blocker.CommitAsync();
        using var closed = await close;
        using var rejected = await reserve;
        Assert.That(closed.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That(rejected.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));
        Assert.That((await rejected.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("errorCode").GetString(), Is.EqualTo("SITE_CLOSED"));
        Assert.That(await db.Reservations.CountAsync(), Is.Zero);
    }

    private static async Task WaitForBlockedWriter(PyxisDbContext db, int expected)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        while (!timeout.IsCancellationRequested)
        {
            var count = await db.Database.SqlQueryRaw<int>("SELECT count(*)::integer AS \"Value\" FROM pg_locks WHERE locktype = 'advisory' AND NOT granted").SingleAsync(timeout.Token);
            if (count >= expected)
                return;
            await Task.Delay(20, timeout.Token);
        }
        Assert.Fail("Writer did not wait for the admission lock.");
    }

    [Test]
    public async Task HierarchyAndExtensionInputsRejectInvalidRefsWithoutMutating()
    {
        var facility = Guid.Parse("20000000-0000-0000-0000-000000000001");
        await Error(Admin, HttpMethod.Post, $"/facilities/{facility}/buildings", new
        {
            code = " b01 ",
            name = "Duplicate"
        }, HttpStatusCode.Conflict, "CODE_EXISTS");
        await Error(Admin, HttpMethod.Post, $"/facilities/{Guid.NewGuid()}/buildings", new
        {
            code = "B",
            name = "Unknown"
        }, HttpStatusCode.NotFound, "RESOURCE_NOT_FOUND");
        using var invalidParent = await Admin.PostAsJsonAsync($"/api/v1/buildings/{BuildingId}/rooms", new
        {
            code = "BAD",
            name = "Bad",
            siteId = Guid.NewGuid()
        });
        Assert.That(invalidParent.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        var site = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}");
        await Error(Admin, HttpMethod.Put, $"/sites/{SiteId}/criticality", new
        {
            criticality = "Unknown",
            version = site.GetProperty("version").GetInt64()
        }, HttpStatusCode.UnprocessableEntity, "CRITICALITY_INVALID");
        await Error(Admin, HttpMethod.Post, $"/sites/{SiteId}/continuity-plans", new
        {
            summary = "",
            recoveryContacts = "Ops",
            procedure = "Recover",
            reviewedAtUtc = DateTimeOffset.UtcNow.AddSeconds(-1)
        }, HttpStatusCode.UnprocessableEntity, "VALUE_INVALID");
        var zone = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}");
        await Error(Admin, HttpMethod.Put, $"/zones/{ZoneId}/aisle-labels", new
        {
            aisle = "Unknown",
            version = zone.GetProperty("version").GetInt64()
        }, HttpStatusCode.UnprocessableEntity, "AISLE_INVALID");
    }

    [Test]
    public async Task AuditKeepsTenantScopeForOwnCancellationAndPlatformScopeForInfrastructure()
    {
        using var tenant = Client("tenant-a");
        var reservation = await Send(tenant, HttpMethod.Post, "/my/rack-reservations", new
        {
            rackId = DemoIds.RackOne,
            startU = 11,
            heightU = 4,
            fromUtc = DateTimeOffset.UtcNow.AddSeconds(-1),
            untilUtc = DateTimeOffset.UtcNow.AddHours(1),
            requestKey = Guid.NewGuid().ToString()
        });
        await Send(tenant, HttpMethod.Post, $"/my/rack-reservations/{Id(reservation)}/cancel");
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<PyxisDbContext>();
        var audit = await db.AuditEvents.SingleAsync(x => x.Action == "racks.cancel-own");
        Assert.That(audit.Scope, Is.EqualTo("Tenant"));
        Assert.That(audit.ActorTenantId, Is.EqualTo(DemoIds.TenantA));
        Assert.That(await db.AuditEvents.AnyAsync(x => x.Action == "development.seed" && x.Scope == "Platform"), Is.True);
    }

    [Test]
    public async Task ReviewRetryReturnsPersistedReservationAfterSiteClosure()
    {
        var body = Window();
        var original = await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", body);
        var site = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}");
        await Send(Admin, HttpMethod.Post, $"/sites/{SiteId}/close", new
        {
            version = site.GetProperty("version").GetInt64()
        });
        var retry = await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", body);
        Assert.That(Id(retry), Is.EqualTo(Id(original)));
        await Error(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(21), HttpStatusCode.Conflict, "SITE_CLOSED");
    }

    [Test]
    public async Task ReviewDeleteRequiresEmptyDraftIncludingPlanAndResponsibleRefs()
    {
        var regions = await Send(Admin, HttpMethod.Get, "/regions");
        var site = await Send(Admin, HttpMethod.Post, "/sites", new
        {
            code = "EMPTY",
            name = "Empty",
            address = "Campus",
            regionId = Id(regions[0]),
            version = 1
        });
        await Send(Admin, HttpMethod.Post, $"/sites/{Id(site)}/continuity-plans", new
        {
            summary = "Plan",
            recoveryContacts = "Ops",
            procedure = "Recover",
            reviewedAtUtc = DateTimeOffset.UtcNow.AddSeconds(-1)
        });
        await Error(Admin, HttpMethod.Delete, $"/sites/{Id(site)}", null, HttpStatusCode.Conflict, "SITE_HAS_RESOURCES");
        var active = await Send(Admin, HttpMethod.Post, "/sites", new
        {
            code = "ACTIVE-EMPTY",
            name = "Active empty",
            address = "Campus",
            regionId = Id(regions[0]),
            version = 1
        });
        await Send(Admin, HttpMethod.Post, $"/sites/{Id(active)}/activate", new
        {
            version = 1
        });
        await Error(Admin, HttpMethod.Delete, $"/sites/{Id(active)}", null, HttpStatusCode.Conflict, "SITE_DELETE_REQUIRES_DRAFT");
    }

    [Test]
    public async Task ReviewAccessPolicyRejectsAdminLockout()
    {
        var zone = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}");
        await Error(Admin, HttpMethod.Put, $"/zones/{ZoneId}/access-policy", new
        {
            accessClass = "Controlled",
            allowedRoles = "Operator",
            version = zone.GetProperty("version").GetInt64()
        }, HttpStatusCode.UnprocessableEntity, "ACCESS_POLICY_LOCKOUT");
        var unchanged = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}");
        Assert.That(unchanged.GetProperty("accessClass").GetString(), Is.EqualTo("Open"));
    }

    [Test]
    public async Task ReviewInactiveRackAndClosedParentsHaveBlockedCapacity()
    {
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/deactivate", new
        {
            version = 1
        });
        var rack = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/occupancy");
        Assert.That(rack.GetProperty("availableU").GetInt32(), Is.Zero);
        Assert.That(rack.GetProperty("blockedU").GetInt32(), Is.EqualTo(42));
        var site = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}/capacity");
        Assert.That(site.GetProperty("availableU").GetInt32(), Is.EqualTo(42));
        var entity = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}");
        await Send(Admin, HttpMethod.Post, $"/sites/{SiteId}/close", new
        {
            version = entity.GetProperty("version").GetInt64()
        });
        var closed = await Send(Admin, HttpMethod.Get, $"/sites/{SiteId}/capacity");
        Assert.That(closed.GetProperty("availableU").GetInt32(), Is.Zero);
        Assert.That(closed.GetProperty("blockedU").GetInt32(), Is.EqualTo(84));
    }

    [Test]
    public async Task ReviewRetryKeepsItsResultAfterTheOriginalWindowExpires()
    {
        var clock = new MutableClock(DateTimeOffset.UtcNow);
        await using var factory = Factory.WithWebHostBuilder(builder => builder.ConfigureServices(services => { services.RemoveAll<TimeProvider>(); services.AddSingleton<TimeProvider>(clock); }));
        using var client = Client("infra-admin", factory);
        var body = Window(from: clock.Now, until: clock.Now.AddMinutes(1));
        var first = await Send(client, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", body);
        clock.Now = clock.Now.AddHours(1);
        var retry = await Send(client, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", body);
        Assert.That(Id(retry), Is.EqualTo(Id(first)));
    }

    private sealed class MutableClock(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = now; public override DateTimeOffset GetUtcNow() => Now;
    }

    private sealed class FailingAudit : IAuditSink
    {
        public Task Append(AuditEnvelope e, CancellationToken ct) => throw new AppFault("AUDIT_UNAVAILABLE", "Audit unavailable.", ErrorKind.Unavailable);
    }

    [Test]
    public async Task ReviewInventoryResolvesOnlyAssetsInTheRequestedRackPage()
    {
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackTwo}/placements", new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = (Guid?)null
        });
        Factory.Services.GetRequiredService<Pyxis.Infrastructure.ExternalAssets.DemoAssetCatalog>().IsAvailable = false;
        var first = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}/inventory?page=1&pageSize=1");
        Assert.That(first.GetProperty("dataCompleteness").GetString(), Is.EqualTo("Complete"));
        Assert.That(first.GetProperty("placements").GetArrayLength(), Is.Zero);
        Assert.That(first.GetProperty("totalRacks").GetInt32(), Is.EqualTo(2));
        var second = await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}/inventory?page=2&pageSize=1");
        Assert.That(second.GetProperty("dataCompleteness").GetString(), Is.EqualTo("Partial"));
    }

    [Test]
    public async Task ReviewReservationHistoryIsPagedAndLayoutContainsOnlyItsInstant()
    {
        for (var i = 0; i < 5; i++)
        {
            var old = await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(21));
            await Send(Admin, HttpMethod.Post, $"/rack-reservations/{Id(old)}/cancel");
        }
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(1));
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", Window(11, from: DateTimeOffset.UtcNow.AddDays(1), until: DateTimeOffset.UtcNow.AddDays(2)));
        var layout = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/layout");
        Assert.That(layout.GetProperty("reservations").GetArrayLength(), Is.EqualTo(1));
        Assert.That(layout.GetProperty("capacity").GetProperty("reservedU").GetInt32(), Is.EqualTo(4));
        var history = await Send(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/reservations?page=1&pageSize=2");
        Assert.That(history.GetProperty("total").GetInt32(), Is.EqualTo(7));
        Assert.That(history.GetProperty("items").GetArrayLength(), Is.EqualTo(2));
        await Error(Admin, HttpMethod.Get, $"/racks/{DemoIds.RackOne}/reservations?pageSize=101", null, HttpStatusCode.UnprocessableEntity, "PAGINATION_INVALID");
    }

    [TestCase(true)]
    [TestCase(false)]
    public async Task ReviewTargetPickerSkipsRestrictedRacksBeforeApplyingTheLimit(bool restricted)
    {
        var zone = await Send(Admin, HttpMethod.Post, $"/rooms/{RoomId}/zones", new
        {
            code = "LOCKED",
            name = "Locked zone",
            purpose = "IT"
        });
        var zoneId = Id(zone);
        using (var scope = Factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<PyxisDbContext>();
            db.Racks.AddRange(Enumerable.Range(0, 101).Select(i => new Pyxis.Domain.Racks.Rack(zoneId, $"AA-{i:D3}", "Restricted rack", 42, null)));
            await db.SaveChangesAsync();
        }
        if (restricted)
            await Send(Admin, HttpMethod.Put, $"/zones/{zoneId}/access-policy", new
            {
                accessClass = "Controlled",
                allowedRoles = "InfrastructureAdmin",
                version = 1
            });
        else
            await Send(Admin, HttpMethod.Post, $"/zones/{zoneId}/deactivate", new
            {
                version = 1
            });
        using var technician = Client("technician");
        var targets = await Send(technician, HttpMethod.Get, "/assets/placement-targets");
        Assert.That(targets.EnumerateArray().Any(x => Id(x) == DemoIds.RackOne), Is.True);
        Assert.That(targets.GetArrayLength(), Is.LessThanOrEqualTo(100));
        Assert.That(targets.EnumerateArray().Any(x => x.GetProperty("zoneCode").GetString() == "LOCKED"), Is.False);
    }

    [TestCase(1)]
    [TestCase(7)]
    [TestCase(9)]
    public async Task ReservationRetriesAcceptSubMicrosecondInputPrecision(int finalTick)
    {
        var now = DateTimeOffset.UtcNow;
        var from = new DateTimeOffset(now.Ticks - now.Ticks % 10 + finalTick, TimeSpan.Zero);
        var body = Window(from: from, until: from.AddHours(1));
        var first = await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", body);
        var retry = await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/reservations", body);
        Assert.That(Id(retry), Is.EqualTo(Id(first)));
    }

    [Test]
    public async Task PurposeChangesValidateAssetsAfterTheFirstInventoryPage()
    {
        using (var scope = Factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<PyxisDbContext>();
            db.Racks.AddRange(Enumerable.Range(0, 101).Select(i => new Pyxis.Domain.Racks.Rack(ZoneId, $"AA-{i:D3}", "Paged rack", 42, null)));
            await db.SaveChangesAsync();
        }
        await Send(Admin, HttpMethod.Post, $"/racks/{DemoIds.RackOne}/placements", new
        {
            assetId = AssetA,
            startU = 11,
            reservationId = (Guid?)null
        });
        await Error(Admin, HttpMethod.Put, $"/zones/{ZoneId}", new
        {
            name = "Zone",
            purpose = "Network",
            environmentalClass = "General",
            temperatureMinC = (decimal?)null,
            temperatureMaxC = (decimal?)null,
            humidityMinPct = (decimal?)null,
            humidityMaxPct = (decimal?)null,
            version = 1
        }, HttpStatusCode.Conflict, "ZONE_PURPOSE_INCOMPATIBLE");
        Assert.That((await Send(Admin, HttpMethod.Get, $"/zones/{ZoneId}")).GetProperty("purpose").GetString(), Is.EqualTo("IT"));
    }
}
