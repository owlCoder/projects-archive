using System.Text.Json;
using NUnit.Framework;
using Pyxis.Contracts;

namespace Pyxis.Contracts.Tests;

public class ContractTests
{
    [Test]
    public void ContractsHaveNoDomainOrPersistenceReferences()
    {
        Assert.That(typeof(SiteDto).Assembly.GetReferencedAssemblies().Where(x => x.Name?.StartsWith("Pyxis.") == true), Is.Empty);
    }

    [Test]
    public void CapacityContractPreservesUnknownData()
    {
        var json = JsonSerializer.Serialize(new CapacityDto(null, null, null, null, null, DateTimeOffset.UtcNow, "NotAvailable"), new JsonSerializerOptions(JsonSerializerDefaults.Web));
        using var document = JsonDocument.Parse(json);
        Assert.That(document.RootElement.GetProperty("totalRackU").ValueKind, Is.EqualTo(JsonValueKind.Null));
        Assert.That(document.RootElement.GetProperty("dataCompleteness").GetString(), Is.EqualTo("NotAvailable"));
    }

    [Test]
    public void ReservationContractHasExplicitUtcWindowAndOwnerScope()
    {
        var dto = new ReservationDto(Guid.NewGuid(), Guid.NewGuid(), 11, 4, DateTimeOffset.Parse("2026-10-13T10:00:00Z"), DateTimeOffset.Parse("2026-10-13T11:00:00Z"), "Confirmed", "Tenant", Guid.NewGuid());
        using var document = JsonDocument.Parse(JsonSerializer.Serialize(dto, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
        Assert.That(document.RootElement.GetProperty("startU").GetInt32(), Is.EqualTo(11));
        Assert.That(document.RootElement.GetProperty("ownerScope").GetString(), Is.EqualTo("Tenant"));
        Assert.That(document.RootElement.GetProperty("fromUtc").GetDateTimeOffset().Offset, Is.EqualTo(TimeSpan.Zero));
    }
}
