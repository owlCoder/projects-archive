using Microsoft.EntityFrameworkCore;
using Pyxis.Application;
using Pyxis.Application.Assets;
using Pyxis.Application.Auditing;
using Pyxis.Application.Racks;
using Pyxis.Application.Sites;
using Pyxis.Application.Spaces;
using Pyxis.Database.Assets;
using Pyxis.Database.Persistence;
using Pyxis.Database.Racks;
using Pyxis.Database.Sites;
using Pyxis.Database.Spaces;
using Pyxis.Infrastructure.Audit;
using Pyxis.Infrastructure.Auth;
using Pyxis.Infrastructure.ExternalAssets;

namespace Pyxis.Api.Composition;

// The composition root: the only place that knows which implementation stands behind each port.
public static class ServiceRegistration
{
    public static IServiceCollection AddPersistence(this IServiceCollection services, AppSettings settings)
    {
        services.AddDbContext<PyxisDbContext>(options => options.UseNpgsql(settings.ConnectionString));
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IAuditOutbox, AuditOutbox>();
        services.AddScoped<IAuditSink, TransactionalAuditSink>();
        services.AddRepository<SitesRepository>();
        services.AddRepository<SpacesRepository>();
        services.AddRepository<RacksRepository>();
        services.AddRepository<AssetsRepository>();
        return services;
    }

    // One scoped instance per request serves the module's repository interface and each narrower store it implements.
    private static void AddRepository<TRepository>(this IServiceCollection services) where TRepository : class
    {
        services.AddScoped<TRepository>();
        foreach (var contract in typeof(TRepository).GetInterfaces())
            services.AddScoped(contract, provider => provider.GetRequiredService<TRepository>());
    }

    public static IServiceCollection AddUseCases(this IServiceCollection services)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddScoped<UseCases>();

        services.AddScoped<ISiteOperationalPolicy, SiteOperationalPolicy>();
        services.AddScoped<SitesService>();
        services.AddScoped<RegionsService>();
        services.AddScoped<SiteStructureService>();
        services.AddScoped<SiteResponsibilitiesService>();
        services.AddScoped<ContinuityPlansService>();

        services.AddScoped<IZonePlacementPolicy, ZonePlacementPolicy>();
        services.AddScoped<RoomsService>();
        services.AddScoped<ZonesService>();
        services.AddScoped<ExpansionPlansService>();

        services.AddScoped<RackAccess>();
        services.AddScoped<RackLayoutReader>();
        services.AddScoped<RacksService>();
        services.AddScoped<ReservationsService>();
        services.AddScoped<PlacementsService>();
        services.AddScoped<IPhysicalAssetLocations, PhysicalAssetLocations>();

        services.AddScoped<AssetAccess>();
        services.AddScoped<AssetChanges>();
        services.AddScoped<IAssetPlacementLifecycle, AssetPlacementLifecycle>();
        services.AddScoped<IAssetCatalogPort, AssetPlacementCatalog>();
        services.AddScoped<AssetsService>();
        services.AddScoped<AssetLifecycleService>();
        services.AddScoped<ComponentsService>();
        services.AddScoped<RmaService>();
        return services;
    }

    // A disabled or unconfigured integration gets an adapter that reports "unavailable"; nothing falls back to fake data.
    public static IServiceCollection AddIntegrations(this IServiceCollection services, AppSettings settings)
    {
        if (settings.CapacityEnabled)
            services.AddScoped<ISiteCapacityReader, SiteCapacityReader>();
        else
            services.AddScoped<ISiteCapacityReader, UnavailableSiteCapacityReader>();

        if (settings.InventoryEnabled)
            services.AddScoped<IZoneInventoryReader, ZoneInventoryReader>();
        else
            services.AddScoped<IZoneInventoryReader, UnavailableZoneInventoryReader>();

        if (settings.UseDevelopmentAuth)
        {
            services.AddSingleton(new DemoAssetCatalog { IsAvailable = settings.DemoAssetsAvailable });
            services.AddSingleton<IAssetCatalogAvailability>(provider =>
                new AssetCatalogAvailability(settings.AssetsEnabled, provider.GetRequiredService<DemoAssetCatalog>()));
            services.AddSingleton<IIdentityLookup, DevelopmentIdentityLookup>();
            services.AddSingleton<IReservationEntitlements, DevelopmentEntitlements>();
        }
        else
        {
            services.AddSingleton<IAssetCatalogAvailability>(new AssetCatalogAvailability(settings.AssetsEnabled));
            services.AddSingleton<IIdentityLookup, UnavailableIdentityLookup>();
            services.AddSingleton<IReservationEntitlements, UnavailableEntitlements>();
        }
        return services;
    }
}
