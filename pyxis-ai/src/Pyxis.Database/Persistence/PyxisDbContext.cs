using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Pyxis.Domain;
using Pyxis.Domain.Assets;
using Pyxis.Database.Assets;
using Pyxis.Domain.Sites;
using Pyxis.Domain.Spaces;
using Pyxis.Domain.Racks;
using Pyxis.Database.Sites;
using Pyxis.Database.Spaces;
using Pyxis.Database.Racks;
namespace Pyxis.Database.Persistence;

public sealed class PyxisDbContext(DbContextOptions<PyxisDbContext> options) : DbContext(options)
{
    public DbSet<Asset> Assets => Set<Asset>();
    public DbSet<AssetComponent> AssetComponents => Set<AssetComponent>();
    public DbSet<AssetChange> AssetChanges => Set<AssetChange>();
    public DbSet<RmaCase> RmaCases => Set<RmaCase>();
    public DbSet<Site> Sites => Set<Site>();
    public DbSet<Region> Regions => Set<Region>();
    public DbSet<Facility> Facilities => Set<Facility>();
    public DbSet<Building> Buildings => Set<Building>();
    public DbSet<Responsibility> Responsibles => Set<Responsibility>();
    public DbSet<ContinuityPlan> ContinuityPlans => Set<ContinuityPlan>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<Zone> Zones => Set<Zone>();
    public DbSet<ExpansionPlan> ExpansionPlans => Set<ExpansionPlan>();
    public DbSet<Rack> Racks => Set<Rack>();
    public DbSet<RackReservation> Reservations => Set<RackReservation>();
    public DbSet<RackPlacement> Placements => Set<RackPlacement>();
    public DbSet<AuditRow> AuditEvents => Set<AuditRow>();
    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Ignore<Entity>();
        SitesModel.Configure(model);
        SpacesModel.Configure(model);
        RacksModel.Configure(model);
        AssetsModel.Configure(model);
        var audit = model.Entity<AuditRow>();
        audit.ToTable("audit_events", "platform_audit");
        audit.HasKey(x => x.Id);
        audit.Property(x => x.Action).HasMaxLength(100);
        audit.Property(x => x.CorrelationId).HasMaxLength(100);
        audit.Property(x => x.Scope).HasMaxLength(40);
        audit.Property(x => x.Outcome).HasMaxLength(40);
    }
}
public sealed class DesignFactory : IDesignTimeDbContextFactory<PyxisDbContext>
{
    public PyxisDbContext CreateDbContext(string[] args)
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__Pyxis") ?? "Host=127.0.0.1;Port=5438;Database=pyxis;Username=pyxis";
        return new(new DbContextOptionsBuilder<PyxisDbContext>().UseNpgsql(connection).Options);
    }
}
public sealed class AuditRow
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ActorId
    {
        get; set;
    }
    public Guid? ActorTenantId
    {
        get; set;
    }
    public string Scope { get; set; } = "";
    public string Action { get; set; } = "";
    public Guid ResourceId
    {
        get; set;
    }
    public DateTimeOffset AtUtc
    {
        get; set;
    }
    public string CorrelationId { get; set; } = "";
    public string Outcome { get; set; } = "";
}
