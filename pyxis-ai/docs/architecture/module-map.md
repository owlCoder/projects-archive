# Modulske granice

| Sloj | Vlasništvo i putanja |
|---|---|
| Domain | `src/Domain/{Sites,Spaces,Racks,Assets}`: entiteti, U/vremenska/weight pravila (`RackOccupancy`), `ErrorCodes`, `Security/` |
| Application | `src/Application/{Sites,Spaces,Racks,Assets}`: use-case servisi po odgovornosti, policies, portovi; `UseCases`, Result, actor, `Auditing/` |
| Database | `src/Database/`: sopstveni repozitorijumi, EF model, migracije, locking (`Persistence/UnitOfWork`) |
| Infrastructure | `src/Infrastructure/`: auth, asset/identity development integracije, audit sink |
| Contracts | `src/Contracts/{Sites,Spaces,Racks,Assets}Contracts.cs`, `IntegrationContracts.cs`, `Vocabulary.cs`: javni DTO-i i integration snapshots |
| Presentation | `src/apps/api/{Composition,Endpoints,Http}`: DI i tanki endpoint-i; `src/apps/web/src/features` React, po jedan fajl za svaku stranicu |

Sites poseduje `sites.*`, Spaces `spaces.*`, Racks `racks.*`, Assets `assets.*`; nijedan application modul direktno ne čita tuđe tabele. SiteCapacityReader i ZoneInventoryReader koriste eksplicitne module-owned portove. Jedan context služi transakciji i composition root-u, bez generičkog repository framework-a. Architecture tests proveravaju reference assembly-ja, dok cross-module table ownership zahteva i code review.

Assets daje autoritativni placement katalog kroz IAssetCatalogPort. Racks daje IPhysicalAssetLocations; lifecycle callback i audit su u istom UOW, bez direktnog čitanja tuđeg DbSet-a ili nested commit-a.

Koren produkcionih projekata je `src/` prema [ADR0012](../adr/0012-source-root.md); podela servisa opisana je u [ADR0010](../adr/0010-repository-layout-and-use-case-structure.md). Assembly i namespace nose prefiks `Pyxis.`, a projekti i folderi samo ime sloja.
