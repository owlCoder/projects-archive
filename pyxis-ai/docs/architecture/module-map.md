# Modulske granice

| Sloj | Vlasništvo i putanja |
|---|---|
| Domain | `src/Pyxis.Domain/{Sites,Spaces,Racks,Assets}`: entiteti, U/vremenska/weight pravila |
| Application | `src/Pyxis.Application`: policies, use-case servisi, Result, actor, portovi |
| Database | `src/Pyxis.Database`: sopstveni repozitorijumi, EF model, migracije, locking |
| Infrastructure | `src/Pyxis.Infrastructure`: auth, asset/identity development integracije, audit sink |
| Contracts | `src/Pyxis.Contracts/{V1,AssetsV1}.cs`: javni DTO-i i integration snapshots |
| Presentation | `apps/api/Program.cs` DI i tanki endpoint-i; `apps/web/src/features` React |

Sites poseduje `sites.*`, Spaces `spaces.*`, Racks `racks.*`, Assets `assets.*`; nijedan application modul direktno ne čita tuđe tabele. SiteCapacityReader i ZoneInventoryReader koriste eksplicitne module-owned portove. Jedan context služi transakciji i composition root-u, bez generičkog repository framework-a. Architecture tests proveravaju reference assembly-ja, dok cross-module table ownership zahteva i code review.

Assets daje autoritativni placement katalog kroz IAssetCatalogPort. Racks daje IPhysicalAssetLocations; lifecycle callback i audit su u istom UOW, bez direktnog čitanja tuđeg DbSet-a ili nested commit-a.
