# Modulske granice

| Sloj | Vlasništvo i putanja |
|---|---|
| Domain | `src/Domain/{Models,Enums,ValueObjects,Rules}/<Modul>/`: entiteti, enum tipovi, value objekti i poslovna pravila; `Exceptions/`, `Security/`, `Shared/` |
| Application | `src/Application/Interfaces/<Uloga>/<Modul>/`: portovi; `Services/<Modul>/`: use-case servisi; `Policies/`, `Queries/`, `Integrations/`, `Authorization/`, `Mappings/`, `Extensions/`, `Auditing/`, `Shared/` |
| Database | `src/Database/{Repositories,Configurations}/<Modul>/`: repozitorijumi i EF konfiguracija; `Models/Auditing/`, `Auditing/`, `Queries/`, `Persistence/`, `Migrations/` |
| Infrastructure | `src/Infrastructure/Authentication/{Claims,Development}/`, `Integrations/{Assets,Identity,Reservations}/`, `Auditing/` |
| Contracts | `src/Contracts/<Modul>/*Contracts.cs`, `Integration/IntegrationContracts.cs`, `Interfaces/IResourceDto.cs`, `Shared/{Common,Vocabulary}.cs` |
| Presentation | `src/apps/api/{Composition,Endpoints,Http}`: DI i tanki endpoint-i; `src/apps/web/src/features` React, po jedan fajl za svaku stranicu |

Sites poseduje `sites.*`, Spaces `spaces.*`, Racks `racks.*`, Assets `assets.*`; nijedan application modul direktno ne čita tuđe tabele. SiteCapacityReader i ZoneInventoryReader koriste eksplicitne module-owned portove. Jedan context služi transakciji i composition root-u, bez generičkog repository framework-a. Architecture tests proveravaju reference assembly-ja, dok cross-module table ownership zahteva i code review.

Assets daje autoritativni placement katalog kroz IAssetCatalogPort. Racks daje IPhysicalAssetLocations; lifecycle callback i audit su u istom UOW, bez direktnog čitanja tuđeg DbSet-a ili nested commit-a.

Koren produkcionih projekata je `src/` prema [ADR0012](../adr/0012-source-root.md); podela servisa opisana je u [ADR0010](../adr/0010-repository-layout-and-use-case-structure.md), a raspored po ulogama u [ADR0013](../adr/0013-role-based-folders.md). `<Modul>` je `Sites`, `Spaces`, `Racks` ili `Assets` gde sloj ima taj modul. Zajednički tipovi ne dobijaju veštački modul.

Na primer, `ISitesRepository` je u `Application/Interfaces/Repositories/Sites/`, `SitesService` u `Application/Services/Sites/`, `SitesRepository` u `Database/Repositories/Sites/`, a `Site` u `Domain/Models/Sites/`. Interfejsi i njihove implementacije nikada ne dele fizički folder.

Assembly i namespace nose prefiks `Pyxis.`, a projekti samo ime sloja. Namespace i dalje označava logički modul, nezavisno od fizičke uloge foldera: `ISitesRepository` i `SitesService` ostaju u `Pyxis.Application.Sites`. Time su postojeći importi, identiteti EF entiteta, migracije i DTO šeme stabilni.
