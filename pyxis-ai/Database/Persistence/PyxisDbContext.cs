using Microsoft.EntityFrameworkCore;
using Pyxis.Database.Assets;
using Pyxis.Database.Racks;
using Pyxis.Database.Sites;
using Pyxis.Database.Spaces;
using Pyxis.Domain;
using Pyxis.Domain.Assets;
using Pyxis.Domain.Racks;
using Pyxis.Domain.Sites;
using Pyxis.Domain.Spaces;

namespace Pyxis.Database.Persistence;

public sealed class PyxisDbContext(DbContextOptions<PyxisDbContext> options) : DbContext(options)
{
    public DbSet<Region> Regions => Set<Region>();
    public DbSet<Site> Sites => Set<Site>();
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

    public DbSet<Asset> Assets => Set<Asset>();
    public DbSet<AssetComponent> AssetComponents => Set<AssetComponent>();
    public DbSet<AssetChange> AssetChanges => Set<AssetChange>();
    public DbSet<RmaCase> RmaCases => Set<RmaCase>();

    public DbSet<AuditRow> AuditEvents => Set<AuditRow>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Ignore<Entity>();
        SitesModel.Configure(model);
        SpacesModel.Configure(model);
        RacksModel.Configure(model);
        AssetsModel.Configure(model);
        AuditModel.Configure(model);
    }
}
