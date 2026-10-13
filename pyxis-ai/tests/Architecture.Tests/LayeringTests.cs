using NUnit.Framework;
using Pyxis.Domain.Sites;
using Pyxis.Application.Sites;
using Pyxis.Database.Sites;
using Pyxis.Infrastructure.Audit;

namespace Pyxis.Architecture.Tests;

public class LayeringTests
{
    [Test]
    public void DomainHasNoOutwardLayerOrFrameworkDependencies()
    {
        var names = typeof(Site).Assembly.GetReferencedAssemblies().Select(x => x.Name!).ToArray();
        Assert.That(names.Where(x => x.StartsWith("Pyxis.") || x.StartsWith("Microsoft.EntityFrameworkCore") || x.StartsWith("Microsoft.AspNetCore")), Is.Empty);
    }

    [Test]
    public void ApplicationDependsOnlyOnDomainAndPublicContracts()
    {
        Assert.That(typeof(SitesService).Assembly.GetReferencedAssemblies().Where(x => x.Name?.StartsWith("Pyxis.") == true).Select(x => x.Name), Is.EquivalentTo(new[] { "Pyxis.Domain", "Pyxis.Contracts" }));
    }

    [Test]
    public void InfrastructureDoesNotReferenceDatabaseOrApi()
    {
        Assert.That(typeof(TransactionalAuditSink).Assembly.GetReferencedAssemblies().Select(x => x.Name), Does.Not.Contain("Pyxis.Database").And.Not.Contain("Pyxis.Api"));
    }

    [Test]
    public void LayersAreSeparateAssemblies()
    {
        Assert.That(new[] { typeof(Site).Assembly, typeof(SitesService).Assembly, typeof(SitesRepository).Assembly, typeof(TransactionalAuditSink).Assembly }.Distinct().Count(), Is.EqualTo(4));
    }
}
