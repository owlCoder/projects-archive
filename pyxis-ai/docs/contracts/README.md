# Javna granica v1

Kanonski DTO-i su u `src/Contracts/` (`<Modul>/*Contracts.cs`, `Integration/IntegrationContracts.cs`, `Shared/Common.cs`, `Shared/Vocabulary.cs`); `IResourceDto` je zasebno u `Interfaces/`. Svi zadržavaju namespace `Pyxis.Contracts`. HTTP snapshot je `openapi-v1.json`, a React tipovi su generisani u `src/apps/web/src/shared/api/contracts.ts`. Promena DTO-a zahteva regenerate i contract check (`check.py full`). Ugovori su implemented/locally verified; consumer timska odobrenja ostaju PENDING, bez izmišljenih potpisa.

| Ugovor | Owner → consumer | Negativni ishod |
|---|---|---|
| SiteReadContract / ISiteOperationalPolicy | Sites → Spaces/Racks | BUILDING_NOT_FOUND, SITE_CLOSED |
| ZoneReadContract / IZonePlacementPolicy | Spaces → Racks | ZONE_NOT_FOUND, ROOM_INACTIVE, ZONE_INACTIVE, forbidden ACL |
| CapacityDto / ISiteCapacityReader | Racks → Sites | NotAvailable + null U, AsOfUtc |
| ZoneInventoryDto / IZoneInventoryReader | Racks + asset port → Spaces | Partial/NotAvailable, known assets only |
| AssetPlacementContract / IAssetCatalogPort | Assets (R1-04) → Racks | ASSET_NOT_FOUND, ASSET_NOT_INSTALLABLE, ASSET_LOOKUP_UNAVAILABLE, CanInstallNew=false |
| IdentityRef / IIdentityLookup | budući R1-09 → Sites | IDENTITY_NOT_FOUND/INACTIVE/LOOKUP_UNAVAILABLE |
| Actor / IActorContext | verifikovani auth → svi moduli | FORBIDDEN, TENANT_SCOPE_DENIED |
| AuditEnvelope / IAuditSink | application write → transactional outbox | failure poništava poslovni upis |

UUID-i su identiteti; UTC date-time ima offset 0. U1 je dno. JSON body ne sme sadržati nepoznata polja. API ne prihvata klijentovu težinu/visinu asset-a ili tenant identitet. ProblemDetails koristi errorCode i correlationId; klijent ne parsira tekst poruke. Page/pageSize su bounded 1..100, page≤1,000,000 za paginirane liste. Child hierarchy katalog API vraća male parent-scoped liste; njihov DB paging je buduće skaliranje, dokumentovano u ograničenjima.

[R1-04 ugovor](R1-04.md) uključuje lifecycle, batch import, components/RMA i atomski physical-location callback. Body prijema sadrži inventarske dimenzije, dok install/move i dalje prihvataju samo asset/target/startU, bez klijentovog tenant-a ili fizičkih snapshot-a.
