# PYXIS — implementacioni plan R1-01, R1-02 i R1-03

**Verzija plana:** 1.0 · **Datum planiranja:** 13.10.2026. · **Status:** plan za implementacionog agenta, ne izveštaj o završenoj implementaciji.

> **Načelo:** implementirati SVE obavezne use-case-ove, SVA poslovna pravila i SVIH DEVET „mogućih proširenja“ za ove tri celine. Termin „moguće proširenje“ je u originalnoj specifikaciji opciono, ali je ovde **obavezno jer je korisnik tako zahtevao**. Ne proširivati druge projektne celine samo zato što su zavisnosti.

## 0. Izvori, usklađivanje i pretpostavke

1. **Normativni izvor:** priložen `ERS_Projektna_Specifikacija.md`: §2.2/Slika 2, §3.1, §5, §7/R1-01–R1-03, §10–11. Redosled: R1-01 → R1-02 → R1-03. Tumačenja nisu normativni zahtevi dok ih tim ne prihvati kao ADR.
2. **Strukturni uzor:** dostavljeni `02 Logger Blogger(1).zip`, konzolni .NET 8 nastavni primer. Stvarno sadrži `Domain`, `Application`, `Database`, `Infrastructure`, `Presentation`, `Tests`, `Directory.Build.props`, arhitektonske NUnit testove, repozitorijume, interfejse, explicit `Result`/`AppError` i composition root. **Ne prepisivati** njegove JSON/in-memory storage implementacije, konzolni UI, `net8.0`, ručni DI ili demonstracione kredencijale. Adaptirati princip zavisnosti na .NET 10 Web API, EF Core/PostgreSQL i React.
3. **Primer user story-ja sa računarskih vežbi nije zasebno priložen.** U `PYXIS_R1_User_Stories.md` primenjen je standardni nastavni obrazac „Kao [uloga], želim [funkcija], kako bih [vrednost]“, sa acceptance kriterijumima u Given/When/Then obliku, zadacima, testovima i sledljivim ID-jem. Ako nastavnici zahtevaju drugačiji šablon, zadržati semantiku pri preformatiranju.
4. **Predlog arhitektonskih odluka:** jedan modularni monolit; jedna fizička PostgreSQL baza; tri logička domena i vlasništva nad tabelama; verifikovani identity claims; API ugovori i testovi. Ove odluke su implementaciona preporuka, a ne direktna naredba iz specifikacije.
5. **Simulacija vremena:** Sprint 1 = dani D1–D3; Sprint 2 = D4–D6; Sprint 3 = D7–D9. To je **simulirani board/kalendar**, ne lažiranje stvarnih vremena commit-ova, review-a ili testova. Svaki sprint završava vertikalnom funkcionalnom celinom, ne samo backend-om.

## 1. Precizna granica scope-a

| Celina | Obavezni sadržaj, bez izuzetka | U ovom planu obavezna proširenja |
|---|---|---|
| **R1-01** | kreiranje/izmena site-a, aktiviranje/privremeno zatvaranje, facility/building evidencija, zbirni pregled kapaciteta, odgovorne osobe; jedinstveni kod, stop novog install/reserve kada je zatvoreno, bez hard delete uz aktivne resurse | geografski regioni; klasifikacija kritičnosti; plan kontinuiteta po lokaciji |
| **R1-02** | prostorije i zone; namena; status prostorije; temperatura/vlaga/pristup; rack-ovi i oprema po zoni; fiksna hijerarhija; zabrana novog rack-a u deaktiviranoj prostoriji; provera zauzete opreme pri promeni namene | hot/cold aisle oznake; kontrolisane zone pristupa; planirana proširenja prostora |
| **R1-03** | registracija rack-a; rezervacija U pozicije; instalacija opreme; premeštanje između rack-ova; zauzetost; bez preklapanja; dovoljan U prostor; ograničenje mase ako postoji; stop na neaktivnom rack-u | grafički U raspored; buduće rezervacije prostora; deterministička preporuka rasporeda prema težini |

**Izričito van implementacionog scope-a:** puni R1-04 lifecycle opreme, R1-06 napajanje, R1-07 hlađenje i telemetrija, R1-08 katalog tenant-a, R1-09 IAM administracija, R1-12 puni audit pretraživač, R2-05 računarske rezervacije, R3-12 kompletan disaster recovery workflow. Za neophodne zavisnosti implementirati samo minimalan *port* i kontrolisani adapter/demo simulator (pozitivan i negativan ishod). To ne umanjuje zahtev da R1-03 stvarno podrži ugradnju/pozicioniranje opreme, rezervaciju U i premeštanje.

## 2. Ključna arhitektonska odluka: fizička infrastruktura ≠ tenant vlasništvo

### 2.1. Granice prema Slici 2

- `DataCenterSite`, `Facility`, `Building`, `Room`, `Zone`, `Rack` su **platformski, fizički resursi** zajedničke infrastrukture. **NE** dodavati mehanički `TenantId` na svaku ovu tabelu: isti rack može pružati uslugu više tenant-a. Za njih je owner `Platform/Infrastructure`.
- `RackSpaceReservation` ima owner scope `Platform` ili `Tenant`; u slučaju tenant scope-a `TenantId` je **obavezan**, dobija se iz verifikovanog principal-a/delegacije i ne sme se poverovati telu zahteva. `RackPlacement` čuva referencu na `AssetId` iz ugovora R1-04 i, ako ugovor označava vlasništvo, tenant kontekst; **ne postaje** evidencija celog asset-a.
- `ResponsiblePersonRef` je identifikator osobe sa minimalnim prikaznim snapshot-om; izvor identiteta i dozvola ostaje R1-09. Site odgovornost nije automatsko pravo pristupa.
- Operater sa eksplicitnim `infrastructure:read`/`infrastructure:manage` može videti odgovarajući fizički inventar; običan tenant korisnik **nema** automatski pristup listi svih site-ova, rack-ova, asset-a ni drugim rezervacijama. Može videti samo posebno projektovan tenant-safe ugovor za sopstvenu rezervaciju ako to permission/entitlement dozvoljava. Za početnu verziju tenant korisnik nema pristup admin inventaru; za tenant-own rezervaciju izložiti zaseban endpoint samo uz proveru scope-a i vlasništva.
- Nema implicitnog superadmin-a na osnovu naziva tenant-a, query parametra `tenantId`, `X-Tenant-Id` header-a, React state-a ili poznatog `Guid`-a. JWT mora imati proverenu signaturu, issuer, audience, exp; zahtev sa nedostajućim/neispravnim tenant ili scope kontekstom se odbija.
- **Zabrane su serverske**: autorizacija endpoint-a PLUS aplikacioni `IActorContext`/`IAuthorizationPolicy` pre read/write use-case-a; repository queries za tenant-owned zapise obavezno dodaju `tenantId` i status, uz proveru parent reference. Za ID iz tuđeg tenant-a vratiti generički `404` (kada skrivanje postojanja ima smisla), a `403` kada principal nema ulogu; nikad ne vraćati tuđe detalje.
- Zajednički audit je platformski sistem: svaki admin write upisuje `ActorId`, `ActorTenantId?`, `Scope`, `Action`, `ResourceId`, UTC vreme, `CorrelationId`, ishod, bez lozinki/tajni/tuđih podataka. Mali lokalni **append-only adapter**/outbox ugovor uz mogućnost zamene R1-12; ne graditi puni R1-12.

### 2.2. Kanonska slika zavisnosti

```mermaid
flowchart TD
  UI[React/Vite Admin UI] --> API[ASP.NET Core API / Composition Root]
  API --> APP[Application: Sites | Spaces | Racks]
  APP --> DOM[Domain: Sites | Spaces | Racks]
  APP --> PORTS[App ports: authorization / clock / assets / audit / capacity]
  DB[(PostgreSQL: sites / spaces / racks sheme)]
  PERSIST[Database / EF adapters] --> DB
  INFRA[Infrastructure: JWT integration / audit / asset simulator] --> PORTS
  PERSIST --> PORTS
  API --> INFRA
  API --> PERSIST
  APP --> CONTRACTS[Versioned cross-team contracts]
```

**Granica među celinama:** `Sites` može pitati `ISiteCapacityReader` bez poznavanja rack tabela; `Spaces` može pitati `IZoneInventoryReader` bez poznavanja asset tabela; `Racks` kroz `ISiteOperationalPolicy`, `IZonePlacementPolicy`, `IAssetCatalogPort` proverava dozvole/validnost pre zauzimanja U. Nema direktnog pozivanja druge celine kroz njen interni `DbSet`/repozitorijum. Adapter može čitati vlasnikove podatke samo preko dogovorenog eksplicitnog internog read interfejsa implementiranog kod owner-a.

### 2.3. Minimalna, ali stvarna bezbednost

1. Production/API režim: standardni ASP.NET Core JWT Bearer/OIDC prema konfigurabilnom `Authority`, `Audience`; validirati claims, fail-closed ako identity provider nije konfigurisan. Korisničku registraciju/login **ne** implementirati jer pripada R1-09.
2. Lokalni test režim: development-only autentikacioni test handler + više testnih principal-a (infra admin, operator read-only, tenant A, tenant B, neautorizovan). U lokalnom demo-u koristiti eksplicitno ograničen dev simulator identiteta; nikada ga ne uključivati u production-u. Nikakve hard-coded produkcione tajne.
3. `IActorContext` iz DI-ja je jedino mesto za očitavanje verifikovanog identiteta; policy-e pozivati i za list/GET i za write; operacije nad `RackSpaceReservation` proveravaju `TenantId`/ownership pojedinačno.
4. Tenant leakage provere: drugi tenant pokušava GET po ID-u, list, cancel, fulfil, move, error payload; tenant A ne vidi tenant B rezervacije ni broj tuđih rezervacija; admin scoped operacije razdvojene od tenant preview-a.
5. Operativna zaštita: bounded pagination, validacija DTO, allowlist CORS origin-a, rate limiting na osetljivim endpoint-ima, ProblemDetails bez stack trace-a, secrets iz environment/user-secrets, strukturisani logovi bez PII.

## 3. Monorepo — organizacija nalik LoggerBlogger primeru

> Važeći raspored projekata je u [ADR0010](../adr/0010-repository-layout-and-use-case-structure.md); stablo ispod je prvobitni plan.

```text
pyxis/
├── AGENTS.md                          # instrukcije izvršnom agentu
├── README.md                          # quickstart, mapa domena, demo
├── PYXIS.slnx                          # .NET 10 solution
├── global.json                        # SDK 10, rollForward latestFeature
├── Directory.Build.props              # nullable, warnings, analyzers
├── Directory.Packages.props           # centralni NuGet paketi
├── .editorconfig
├── .gitignore
├── package.json                       # npm workspaces za apps/web
├── package-lock.json                  # commitovati; npm ci u CI
├── docker-compose.yml                 # samo PostgreSQL + opcioni API/web
├── .env.example                       # bez tajni
├── apps/
│   ├── api/                            # Presentation: ASP.NET Core Web API
│   │   ├── Program.cs                  # composition root, bez business logike
│   │   ├── Endpoints/{Sites,Spaces,Racks}/
│   │   ├── Middleware/
│   │   └── OpenApi/
│   └── web/                            # React + Vite + TypeScript strict
│       ├── src/
│       │   ├── app/{router,providers,layout}/
│       │   ├── features/sites/{api,components,pages,schemas,tests}/
│       │   ├── features/spaces/{api,components,pages,schemas,tests}/
│       │   ├── features/racks/{api,components,pages,schemas,tests}/
│       │   └── shared/{api,ui,auth,utils}/
│       ├── e2e/
│       └── package.json
├── src/
│   ├── Pyxis.Domain/
│   │   ├── Sites/{Entities,ValueObjects,Enums,Rules}/
│   │   ├── Spaces/{Entities,ValueObjects,Enums,Rules}/
│   │   └── Racks/{Entities,ValueObjects,Enums,Rules}/
│   ├── Pyxis.Application/
│   │   ├── Sites/{Commands,Queries,Interfaces,Contracts}/
│   │   ├── Spaces/{Commands,Queries,Interfaces,Contracts}/
│   │   ├── Racks/{Commands,Queries,Interfaces,Contracts}/
│   │   └── Abstractions/{Result,Actor,Audit,Clock}/
│   ├── Pyxis.Database/
│   │   ├── Persistence/PyxisDbContext.cs
│   │   ├── Sites/{Configurations,Repositories}/
│   │   ├── Spaces/{Configurations,Repositories}/
│   │   ├── Racks/{Configurations,Repositories}/
│   │   └── Migrations/
│   ├── Pyxis.Infrastructure/
│   │   ├── Auth/
│   │   ├── Audit/
│   │   ├── ExternalAssets/{Contracts,Adapters,Demo}/
│   │   └── DependencyInjection.cs
│   └── Pyxis.Contracts/                # mali, verzionisani ugovori za druge timove
├── tests/
│   ├── Pyxis.Domain.Tests/
│   ├── Pyxis.Application.Tests/
│   ├── Pyxis.Integration.Tests/
│   ├── Pyxis.Contracts.Tests/
│   └── Pyxis.Architecture.Tests/
├── docs/
│   ├── architecture/{context,tenant-boundary,module-map,data-model}.md
│   ├── adr/0001-...md ...
│   ├── contracts/{README,R1-01,R1-02,R1-03}.md
│   ├── sprints/{sprint-01,sprint-02,sprint-03}.md
│   ├── stories/                          # 24 zasebne kartice ili link do backlog-a
│   ├── demos/{s1,s2,s3}.md
│   ├── testing/test-matrix.md
│   ├── runbook.md
│   └── known-limitations.md
└── .github/{workflows/ci.yml,pull_request_template.md}
```

**Kompromis protiv overengineering-a:** slojevi su zasebni .NET projekti kao u LoggerBlogger primeru, a tri domenske celine su feature folderi unutar njih. **Ne** praviti 4×3 posebna projekta, mikroservise, generički CRUD framework, bus, CQRS/MediatR biblioteku, DDD factory/repository za svaku tabelu ili višak DTO/mapera. `Commands/Queries` su organizacione kategorije i obični application servisi/handleri; bez suvišnog dispatch framework-a. `Domain` nema EF/HTTP/React zavisnosti. `Application` nema zavisnost na Database/Infrastructure/API. `Database` i `Infrastructure` implementiraju Application portove, `api/Program.cs` ih povezuje. `Pyxis.Contracts` sadrži samo javne tipove, ne domenske entitete.

### 3.1. Strategija baze

- **Jedna fizička PostgreSQL baza**, jedan `PyxisDbContext` samo zbog lokalne jednostavnosti transakcija; logičke sheme `sites`, `spaces`, `racks`, `platform_audit`; `IEntityTypeConfiguration<T>` raspoređen po vlasničkom modulu. Svaka modul-shema ima imenovane migracione blokove i code review owner-a. Drugi modul **ne pristupa** tuđim `DbSet` direktno.
- Osnovne tabele: `sites.data_center_sites`, `sites.facilities`, `sites.buildings`, `sites.site_responsibilities`, `sites.geo_regions`, `sites.continuity_plans`; `spaces.rooms`, `spaces.zones`, `spaces.zone_environment_limits`, `spaces.zone_access_policies`, `spaces.space_expansion_plans`; `racks.racks`, `racks.rack_reservations`, `racks.rack_placements`, `platform_audit.audit_events`.
- Svi spoljašnji `Id` kao UUID; public code string (`SiteCode`, `RoomCode`, `ZoneCode`, `RackCode`) imaju dokumentovanu stabilnost i **bazu unique constraint** u odgovarajućem scope-u. Pri upisu `Trim`, case-fold/normalizacija pre poređenja. `SiteCode` globalno unique; `BuildingCode` unique u facility; `RoomCode` unique u building; `ZoneCode` unique u room; `RackCode` unique u zone (ako tim odabere globalni inventarski kod, dokumentovati ADR pre migracije).
- `RowVersion`/`xmin`-ekvivalent ili eksplicitni integer `Version` za optimistic concurrency; konflikt mapirati na `409`. Sve vremenske oznake `timestamptz` UTC; decimalni kg/°C/% sa eksplicitnim jedinicama, bez float obračuna mase i bez local-date implicitnih konverzija.
- Indeksi za parent FK, (`siteId`,`status`), (`roomId`,`status`), (`zoneId`,`status`), (`rackId`,`StartU`), (`tenantId`,`status` na rezervacijama); unikatan aktivan `AssetId` za placement. Kompleksno prostorno preklapanje proveravati aplikaciono unutar transakcije pod zaključanim rack-om i konflikt testovima, ne preuranjeno generičkim constraint DSL-om.
- Migracija + seed dvaju tenant-identiteta preko **dev auth** samo u development/test; fizički demo sa dva site-a, dva facility-ja, više room/zone/rack, jednim zauzetim asset-om, konfliktom rezervacije i periodima. Seed mora biti deterministički i idempotentan; ne menjati postojeće produkcione podatke.

### 3.2. Minimalni model domena

```text
GeoRegion(RegionCode, Name)          1 ── * DataCenterSite(SiteCode, Name, Address,
                                                        Status, Criticality, Version)
DataCenterSite 1 ── * Facility(FacilityCode, Name, Status)
Facility       1 ── * Building(BuildingCode, Name, Status)
Building       1 ── * Room(RoomCode, Name, Status)
Room           1 ── * Zone(ZoneCode, Purpose, EnvironmentalClass,
                             AccessClass, TemperatureMinC, TemperatureMaxC,
                             HumidityMinPct, HumidityMaxPct, HotColdAisleTag?)
Zone           1 ── * Rack(RackCode, HeightU, WeightLimitKg?, Status, Version)
Rack           1 ── * RackSpaceReservation(StartU, HeightU, FromUtc, UntilUtc,
                                            Status, OwnerScope, TenantId?)
Rack           1 ── * RackPlacement(AssetId, StartU, HeightU, WeightKg?, InstalledAtUtc)
Site           1 ── * SiteResponsiblePerson(IdentityRef, Responsibility)
Site           1 ── * ContinuityPlan(Version, Summary, RecoveryContacts, Procedure,
                                       ReviewedAtUtc, Status)
Site/Building  1 ── * SpaceExpansionPlan(ProposedDimensions, TargetUtc, Status)
Zone           1 ── * ZoneAccessPolicy(RequiredPermission, AllowedRoles?)
```

- **`Facility` i `Building` nisu synonymi:** Facility je organizacioni/kompleksni deo lokacije, Building fizički objekat. Ako jedna lokacija ima jednu zgradu, seed i UI to jasno prikazuju bez suvišne hijerarhije izmišljenih nivoa.
- Fizički parent veze nakon kreiranja **ne mogu** tiho da se promene (reparent je posebno koordinisano premeštanje uz proveru dece, nije u ovoj verziji).
- `OperationalStatus`: `Draft`, `Active`, `TemporarilyClosed`, `Deactivated` za site; `Active`/`Inactive` za room/rack (zone inherits room/status i može imati `Active`/`Inactive` po odluci). Promena `Closed -> Active` je eksplicitna i auditovana; `Deactivated` ne briše podatke niti automatski relokuje asset-e.
- `Purpose`: `IT`, `Network`, `Storage`, `Utilities`, `Mixed` (konfigurisani skup). To je domenska kompatibilnost zone, **nije** kompletan R1-10 kataloški servis.
- Zone environmental limits su dozvoljene granice, nisu stvarna senzorska merenja. `AccessClass` i kontrolisane zone su **aplikaciona/operativna ograničenja**, ne implementacija brave/pasosa/terminala (R1-19/23).
- `RackPlacement` je **fizički položaj i link na asset**, ne menja R1-04 status iz `Received` u `Operational`; takav događaj/ugovor može se izdati tek kada upstream postoji.

## 4. Portovi i cross-team ugovori — ugovoriti pre koda

| Ugovor i owner | Consumer | Podaci/semantika | Negativni ishod |
|---|---|---|---|
| `SiteReadContract v1` — R1-01 | R1-02, R1-03 | `SiteId`, `FacilityId`, `BuildingId`, `Status`, `IsPlacementAllowed` | `SITE_NOT_FOUND`, `SITE_CLOSED` |
| `ISiteCapacityReader` — R1-03 pruža rezultat R1-01 | R1-01 | `TotalRackU`, `OccupiedU`, `ReservedU`, `AvailableU`, `RackCount`, `AsOfUtc`, `DataCompleteness` | `CAPACITY_UNAVAILABLE` umesto lažne nule |
| `ZoneReadContract v1` — R1-02 | R1-03, R1-04 | `ZoneId`, `RoomId`, `SiteId`, status, purpose, ograničenja, access policy | `ROOM_INACTIVE`, `ZONE_RESTRICTED`, `ZONE_PURPOSE_INCOMPATIBLE` |
| `IZoneInventoryReader` — R1-03/R1-04 adapters | R1-02 | `RackSummary[]`, `AssetSummary[]` samo u autorizovanom scope-u, status svežine | `INVENTORY_UNAVAILABLE` |
| `AssetPlacementContract v1` — očekivani R1-04, privremeno demo adapter | R1-03 | `AssetId`, `HeightU`, `WeightKg?`, `AllowedZonePurposes`, `LifecycleStatus`, `OwnerTenantId?` | `ASSET_NOT_FOUND`, `ASSET_NOT_INSTALLABLE`, `ASSET_LOOKUP_UNAVAILABLE` |
| `Identity/Authorization contract` — očekivani R1-08/09, preko token claims | sve tri | `ActorId`, `TenantId?`, `Permissions`, validirani `Membership`/scope | `UNAUTHENTICATED`, `FORBIDDEN`, `TENANT_SCOPE_DENIED` |
| `AuditSink` — integraciona granica za R1-12 | sve tri | admin promene i korelacija | audit write fail mora biti transakciono konzistentan ili eksplicitno retry/outbox stanje |

**Lifecycle:** svaki javni ugovor dobija dokument `docs/contracts/R1-XX.md` sa owner-om, consumer-om, JSON schema/OpenAPI ili C# kontraktom, error kodovima, verzijom i stanjem `DRAFT → ACCEPTED → DEPRECATED → RETIRED`. `ACCEPTED` tek kada postoji izvršiv contract test. Breaking promene imaju koordinisani review. Simulirani adapteri moraju pokrivati uspeh, nepostojeći ID, nevalidan status i nedostupnost.

**Posebna pravila za preuranjeni upit:** u Sprintu 1 site kapacitet prikazati kao `DataCompleteness: NotAvailable`, `TotalRackU: null`, uz validne brojeve facility/building; **ne** izmišljati 0 U. U Sprintu 2 inventar zone bez R1-03/R1-04 je `NotAvailable` ili prazna lista samo ako sistem **pouzdano zna** da je prazna. U Sprintu 3 adapter za R1-03 daje stvaran rack prikaz; za opremu može da pokaže poznate `AssetId`/test snapshot dok R1-04 ne stigne, uz javno obeleženu provizornost.

## 5. Tehnologije, paketna politika i alati

| Deo | Izbor | Napomena |
|---|---|---|
| Backend | **C# / .NET 10, ASP.NET Core 10 Web API** | `net10.0`, Nullable, DI, options validation, ProblemDetails, Swagger/OpenAPI u dev-u; .NET 10 je LTS do novembra 2028. |
| Baza | **PostgreSQL + EF Core 10 / Npgsql provider kompatibilan sa EF 10** | Bez nepotrebnog miksovanja EF/Dapper; DB migracije iz repozitorijuma. |
| Backend test | **NUnit**, Moq (samo gde pomaže), ASP.NET Core WebApplicationFactory, Testcontainers PostgreSQL | Unit ne traži Docker, integration podiže pravi Postgres. |
| Frontend | **React 19, Vite 8, TypeScript 7 strict**, npm | Proveriti kompatibilnost Node LTS i peer-dependencies pri init-u. |
| UI | React Router, TanStack Query, React Hook Form, Zod 4, CSS Modules/obični CSS tokens | Nema potrebe za Redux, Next.js, velikim UI design systemom. |
| Frontend test | Vitest, Testing Library, Playwright za ključni E2E | Fokusi na korisničke interakcije i tenant autorizaciju. |
| API tipovi | OpenAPI → generisani TS tipovi ili tanak typed client | Ne pisati ručno dve verzije DTO-a bez contract testa. |
| CI | GitHub Actions ili ekvivalent, Docker Compose lokalno | `dotnet restore/build/test/format`, `npm ci/lint/typecheck/test/build`, test DB migracija, e2e smoke. |

**Trenutno proverene npm stable verzije (13.10.2026, primer, NE hard-code ako se kompatibilnost promeni):** `react 19.3.0`, `vite 8.3.4`, `typescript 7.0.2`, `@vitejs/plugin-react 6.1.2`, `react-router 8.4.0`, `@tanstack/react-query 5.104.2`, `react-hook-form 7.90.0`, `zod 4.6.5`, `vitest 5.0.4`, `@testing-library/react 16.3.3`, `@playwright/test 1.64.0`. Referentni izvori: [npm/react](https://www.npmjs.com/package/react), [npm/vite](https://www.npmjs.com/package/vite), [npm/typescript](https://www.npmjs.com/package/typescript), [npm/react-router](https://www.npmjs.com/package/react-router), [npm/TanStack Query](https://www.npmjs.com/package/@tanstack/react-query), [npm/Vitest](https://www.npmjs.com/package/vitest), [Microsoft .NET lifecycle](https://learn.microsoft.com/en-us/lifecycle/products/microsoft-net-and-net-core). Agent tokom implementacije navodi proverene verzije i izvore u `docs/architecture/dependencies.md`; pre instaliranja proverava `npm view <package> version`, `npm view <package> engines`, `npm view <package> peerDependencies`, `npm audit` i koristi **najnovije međusobno kompatibilne stabilne** verzije, bez beta/alpha/rc. Zaključati tačne verzije u `package-lock.json` i voditi evidenciju izbora (za NuGet isto pravilo preko centralnog package management-a). **Ne koristite `latest` u CI deployment konfiguraciji bez lockfile-a.**

### 5.1. Plan komandi za proveru

```bash
dotnet --info
dotnet restore PYXIS.slnx
dotnet build PYXIS.slnx --configuration Release --no-restore
dotnet test PYXIS.slnx --configuration Release --no-build
dotnet format PYXIS.slnx --verify-no-changes
npm ci
npm run lint --workspace=apps/web
npm run typecheck --workspace=apps/web
npm run test --workspace=apps/web
npm run build --workspace=apps/web
npm audit --omit=dev
# Integration/E2E: docker compose up -d db; migracija nad praznom bazom;
# contract tests, Playwright smoke, potom docker compose down.
```

Ne prikazivati komandu kao prošlu dok zaista nije uspešno izvršena. Pri inicijalizaciji definisati stvarne `package.json` skripte/putanje tako da komande zaista rade. SDK/Node verzije dokumentovati u README-u i CI-u. 

## 6. Business invariants i rubni slučajevi — zajednička implementaciona politika

1. **Identitet:** UUID je tehnički identifikator, poslovni kod je normalizovan, unique DB constraint i konflikt `409`; prazan, whitespace, predugačak i pogrešan format `400`/`422`. Uporedne provere case-insensitive sa konzistentnom DB kolacijom/normalizovanim ključem.
2. **Hijerarhija:** site → facility → building → room → zone → rack je jedna nedvosmislena grana; parent mora postojati; cross-site attach/reparent bez eksplicitne migracije je zabranjen. Pristup parent-u proverava se pre izlaganja child detalja.
3. **Stanja:** site closed/deactivated i room inactive i rack inactive **odbacuju** sve nove rack/reserve/install akcije nizvodno; postojeće evidencije ostaju vidljive autorizovanom operateru. Ponovni aktivacioni prelaz je dozvoljen samo uz validan parent/status i audit.
4. **Promene sa efektom na decu:** ako promena namene zone nije kompatibilna sa postojećim položajima opreme (preko `IAssetCatalogPort`), odbiti; ako adapter ne radi a ima opreme, **fail-closed** sa stabilnim kodom; ako nema opreme, nije potreban asset lookup. Deaktivacija prostorije ne briše postojeće rack-ove.
5. **Temperatura/vlaga:** `min <= max`, razuman dokumentovan opseg Celsius, vlažnost u 0–100 %, oba minimum/maximum moraju biti ili definisana u paru ili potpuno null; normalizovati decimalne vrednosti, nema negativne vlažnosti. Ne tvrdimo da ovi opsezi predstavljaju industrijski sertifikat.
6. **U rangovi:** `StartU` je **1-based od dna**, `HeightU >= 1`, oba integer; zauzima zatvoren interval `[StartU, StartU + HeightU - 1]`; `end <= Rack.HeightU`, zaštititi od overflow-a. `Rack.HeightU` ograničiti dogovorenim dokumentovanim konstruktorskim opsegom (npr. 1–60 U), ne proizvoljnim UI-only pravilom.
7. **Prostorna kolizija:** dva intervala se preklapaju ako `a.start <= b.end && b.start <= a.end`; već instalirani placement traje dok nije uklonjen; on blokira i sadašnje i buduće rezervacije istih U. Rezervacije `[FromUtc, UntilUtc)` se preklapaju samo ako se preklapaju i vremenski i po U. Susedni `U1–U4` i `U5–U8` nisu kolizija; periodi `[10,11)` i `[11,12)` nisu vremenska kolizija.
8. **Masa:** `WeightLimitKg?` null = pravilo mase nije modelovano; kada postoji, `sum(InstalledWeightKg) + NewWeightKg <= Limit`; ako asset masa nije poznata, **odbiti** instalaciju u ograničen rack (`ASSET_WEIGHT_UNKNOWN`). Jednaka granica se prihvata; računati `decimal`, ne `float`; rezervacija prostora ne rezerviše automatski masu.
9. **Rezervacija:** ima owner/scope, stanje `Confirmed/Fulfilled/Cancelled` i prozor; otkazana/istekla ne zauzima trenutno U. Instalacija po rezervaciji proverava identičan rack, opseg, ovlašćenje, trenutnu validnost, zatim atomarno fulfil + placement. Rezervacija istog U od drugog vlasnika nije dozvoljena u preklopljenom prozoru.
10. **Jedan asset — jedno mesto:** globalni aktivni `AssetId` sme biti instaliran jednom. Move između rack-ova je **jedna transakcija**: validirati target, simultano osloboditi source i popuniti target ili rollback; `sameRack` preslaganje je posebno validiran move, a `sameRack/sameU` je idempotentan `NoChange` ili jasno odbijen bez mutacije.
11. **Konkurentnost:** najkritičniji slučaj su dve istovremene rezervacije/instalacije istog U i promena statusa site/room/rack tokom instalacije. Use-case obaviti u DB transakciji, zaključati relevantne parent/rack redove **u kanonskom redosledu site → room → zone → rack**, ponovo proveriti status i kolizije pod lock-om; konflikte vratiti kao `409`/stabilan business error. Za multi-rack move zaključati rack-ove po sortiranom ID-ju. Dodati race integration testove. Ako se izabere drugi mehanizam (npr. SERIALIZABLE+retry), **dokazati** istu invarijantu i zabeležiti ADR.
12. **Nedostupna integracija:** ako `AssetCatalog` ili relevantan policy nije dostupan, ne zauzimati U niti menjati status; ako audit sink privremeno padne, transakciono upisati lokalni audit/outbox zapis ili vratiti neuspeh celog write-a; ne dozvoliti „uspešna izmena bez obaveznog traga“.
13. **Idempotentnost:** POST reserv/install/move koristi `Idempotency-Key` samo za operacije gde klijent/retry može ponoviti fizičku promenu; minimalno persisted request key + actor + operation + request hash + result po TTL politici (ili jedinstveni poslovni identifikator kada je prirodan). Isti key/isti body → isti ishod, isti key/različit body → `409`. Ako ovo preoptereti scope, obavezno bar zaštita jedinstvenim constraint-om i precizna dokumentacija retry ponašanja.
14. **Brisanje:** nema hard DELETE site-a sa aktivnim resursima, niti kaskadnog brisanja zgrada, soba, rack-ova i audit-a. Glavni UI nudi deactivate/close; tehnički delete samo za strogo dokazivo prazne draft zapise ako je potreban, uz admin permission.
15. **Greške:** `ProblemDetails` s poljima `type`, `title`, `status`, `detail` (bez PII), `errorCode`, `correlationId`; razlikovati `400/422` validaciju, `401` auth, `403/404` access, `404` nepostojeći, `409` state/overlap/concurrency, `503` upstream unavailable, `500` neočekivano. Frontend mapira `errorCode` na čitljivu poruku.

## 7. API oblik — predlog javne granice v1

Svi endpoint-i su pod `/api/v1`, svi list endpoint-i imaju `page`, `pageSize` (npr. default 20, max 100), eksplicitnu sort/filter semantiku. Authorization iz principal-a na SERVERU; `tenantId` u payload-u ne daje privilegije.

### R1-01 — Sites

```http
GET    /sites?status=&regionCode=&page=&pageSize=
POST   /sites
GET    /sites/{siteId}
PUT    /sites/{siteId}                      # If-Match/Version
POST   /sites/{siteId}/activate
POST   /sites/{siteId}/close
POST   /sites/{siteId}/deactivate
GET    /sites/{siteId}/capacity
GET    /sites/{siteId}/facilities
POST   /sites/{siteId}/facilities
PUT    /facilities/{facilityId}
POST   /facilities/{facilityId}/buildings
GET    /sites/{siteId}/responsibles
PUT    /sites/{siteId}/responsibles         # replace/set sa proverom identity ref
GET    /regions
POST   /regions
PUT    /sites/{siteId}/criticality
GET    /sites/{siteId}/continuity-plans
POST   /sites/{siteId}/continuity-plans
PUT    /sites/{siteId}/continuity-plans/{planId}
```

### R1-02 — Spaces

```http
GET    /buildings/{buildingId}/rooms
POST   /buildings/{buildingId}/rooms
PUT    /rooms/{roomId}
POST   /rooms/{roomId}/activate
POST   /rooms/{roomId}/deactivate
GET    /rooms/{roomId}/zones
POST   /rooms/{roomId}/zones
PUT    /zones/{zoneId}                      # name, purpose, classes, constraints
GET    /zones/{zoneId}
GET    /zones/{zoneId}/inventory             # rack/asset projected read
PUT    /zones/{zoneId}/aisle-labels
PUT    /zones/{zoneId}/access-policy
GET    /buildings/{buildingId}/expansion-plans
POST   /buildings/{buildingId}/expansion-plans
POST   /expansion-plans/{id}/approve
POST   /expansion-plans/{id}/apply           # eksplicitno, idempotentno
```

### R1-03 — Racks

```http
GET    /zones/{zoneId}/racks
POST   /zones/{zoneId}/racks
GET    /racks/{rackId}
PUT    /racks/{rackId}                      # osnovna svojstva uz invariant check
POST   /racks/{rackId}/activate
POST   /racks/{rackId}/deactivate
GET    /racks/{rackId}/occupancy?atUtc=
GET    /racks/{rackId}/layout?atUtc=        # U -> free/reserved/occupied
POST   /racks/{rackId}/reservations         # StartU, HeightU, [FromUtc,UntilUtc)
GET    /racks/{rackId}/reservations
POST   /rack-reservations/{reservationId}/cancel
POST   /racks/{rackId}/placements           # assetId, startU, reservationId?
POST   /rack-placements/{placementId}/move  # targetRackId,targetStartU
GET    /racks/{rackId}/placement-suggestions?assetId=
GET    /my/rack-reservations                # tenant-safe samo ownership
```

**Request/response primer (ilustrativno):** `POST /racks/{id}/placements` `{ "assetId":"<uuid>", "startU": 11, "reservationId": null }`; asset visina i težina se uzimaju iz `IAssetCatalogPort`, **ne veruje se** klijentovoj masi/visini. `409 {"errorCode":"RACK_POSITION_OCCUPIED",...}` je očekivan ishod, ne server exception.

## 8. Sprint 1 — R1-01: lokacije i objekti (D1–D3)

**Sprint cilj:** autentikovan operater kreira site/hijerarhiju, menja status uz čuvanje invarijanti, dodeljuje odgovorne osobe, vidi agregat sa iskrenom označenom dostupnošću, upravlja regionom/kritičnošću/planom kontinuiteta. Potpun responsive UI, testovi, migracije i demo.

| Dan | Koraci agenta — redosled; obavezno paralelizovati samo nezavisne zadatke | Dokaz izlaza |
|---|---|---|
| **D1** | `chore` monorepo, .NET solution/layers/test, Vite TS strict, Postgres Compose, formatting/lint/CI, ADR-0001/0002, `Result/Error`, `IActorContext` auth i audit; napisati R101-US01..US08; model Site/Address/Facility/Building/Region/Status i migracije, unique test | Clean clone/boot; API health; `SiteCode` unique DB test; zaštita anon pristupa |
| **D2** | R101-US01–US05 kompletna vertical slice: create/update/status, facilities/buildings, odgovorni (validated refs), agregat read adapter, endpoint-i, React liste/detalji/forme/status potvrde; negativni testovi za close/deactivate/delete | Aktivacija radi; closed site blokira nove placements preko policy contract; capacity bez rack modula je `NotAvailable`, ne zero |
| **D3** | R101-US06–US08: regioni, criticality, verzionisan continuity plan; UI, testovi, API/error schema, audit, demo/seed, PR review/CI/QA; Sprint Review/Retro; `sprint-01.md` | Region filter, kritičnost, istorija continuity-plan verzija, svi acceptance testovi zeleno |

**Sprint 1 granični testovi (minimum):** `SiteCode` `abc`/` ABC ` nije drugi site; closed vs deactivate razlikovati; dva paralelna create-a istog koda → jedan konflikt; `SiteId` drugog scope-a 403/404; nepostojeći `ResponsiblePersonRef` → nema upisa; unknown status transition odbijen; empty site ne daje lažnu kapacitetnu nulu; greška audit-a ne ostavlja tihu izmenu; region code unique; continuity plan ima validnu verziju i datum pregleda.

**Demo:** Operator kreira region `EU-SOUTH`, site `NS-01`, facility i building, dodeli odgovornu osobu, klasifikuje kao Critical, registruje i verzionira continuity plan, aktivira pa zatvori; pokušaj rezervisanja nove opreme preko `ISiteOperationalPolicy` mora dati `SITE_CLOSED`. Kapacitet ekrana opisuje da još nema spojenih rack podataka.

## 9. Sprint 2 — R1-02: prostorije i zone (D4–D6)

**Sprint cilj:** puna fizička hijerarhija i ograničenja zone, validne status/promene namene, pregled opreme/rack-ova preko eksplicitnih read contract-a, sva tri proširenja i korisnički UI.

| Dan | Koraci agenta | Dokaz izlaza |
|---|---|---|
| **D4** | Učitati Sprint 1 bez regresije; potpisati `SiteReadContract v1`; model Room/Zone, parent constraints i migracije; R102-US01, US03 uz status policy; UI navigacija site → facility → building → room | Room ne može nastati pod nepostojećim/inaktivnim parent-om; aktivacija ima audit |
| **D5** | R102-US02, US04, US05: purpose/compatibility rule sa demo AssetCatalog negativnim odgovorom, temp/humidity/access constraints, inventory projection, React forme, detail i čitljiv empty/unavailable states | Ne dozvoliti promenu purpose pri kompatibilno neusaglašenoj opremi; validirati `min<=max`; list permissions u API-u |
| **D6** | R102-US06–US08: aisle labels, access-policy za controlled zones, expansion plans Draft→Approved→Applied, bez uticaja draft-a na realni kapacitet; UI i E2E, integracioni tests; sprint PR/review/CI/demo/retro | Odbijena neovlašćena promena restricted zone; `apply` expansion jednom; rack query adapter spreman za Sprint 3 |

**Sprint 2 granični testovi:** zona bez parent room-a odbijena; drugi site/ID leak zabranjen; soba inactive → novo postavljanje rack-a odbijeno (port contract test još bez pravog R1-03); purpose change sa prisutnom inkompatibilnom opremom/asset lookup 503 → odbijen bez izmene; vlažnost -1, 101 i min>max invalid; pristup u `Controlled` zoni bez odgovarajućeg prava 403; `Applied` proširenje ne može ponovo proizvesti sobu; planned area se ne računa u real occupancy; inventory `Unavailable` nije isto što i `[]`.

**Demo:** Na `NS-01` kreirati room `R01`, zone `Z-IT`, `Z-NET`, staviti temperaturne i pristupne granice, označiti hot/cold aisle, simulirati opremu i pokušati ilegalnu promenu namene, napraviti nacrt proširenja i odobriti/aplicirati ga, uz prikaz razlike planirano/aktivno.

## 10. Sprint 3 — R1-03: rack-ovi i prostorni kapacitet (D7–D9)

**Sprint cilj:** realan, konkurentno bezbedan U raspored i capacity; reserve/install/move rade sa statusima Site/Room/Zone/Rack, tenant scope-om, asset contract-om, weight limit-om, proširenjima i UI-jem; R1-01/02 read aggregati sada koriste rack podatke.

| Dan | Koraci agenta | Dokaz izlaza |
|---|---|---|
| **D7** | R103-US01, US02, US05: Rack model/versions, U interval funkcije, reservation statuses/time ranges, DB lock/transaction strategija i concurrent integration tests; rack create/status/capacity endpoint + UI; site/zone readiness | Rack ispod inactive room ili closed site ne može nastati; isti U ne može dvaput rezervisati; nezavisni susedni intervali prolaze |
| **D8** | R103-US03, US04: asset contract/adapter i test doubles; instalacija iz rezervacije i direktno, masa/purpose/status/parent validacija; premeštanje sa atomic transaction i ordering lock, korigovanje capacity read side; React install/move dialogs | Instalacija na zauzeti U → 409; višak kg → 409; failure target move ostavlja source netaknut; tenant B ne koristi rezervaciju tenant A |
| **D9** | R103-US06–US08: accessible grafički prikaz U mapa, buduće rezervacije sa UTC periodima, jednostavan objašnjiv heuristic weight placement, React prikaz alternativnih kandidata; 3-modularni E2E/demo, perf/edge QA, docs/contracts, PR review/CI, retro i release note | E2E site→zone→rack→reserve→install→move→occupancy→capacity; double request race samo 1 uspeva; svi extension scenariji pokriveni |

**Sprint 3 granični testovi:** U0, negativno, 0-height, over-boundary, int overflow; potpuno preklapanje, delimično, identične granice, susedni U, više non-contiguous rezervacija; vremenski dodirni prozori ne kolidiraju; rezervacija iz prošlosti/istekla se ne fulfil-uje; instant delete nije storage lifecycle; double-install jednog AssetId u dva rack-a → odbijanje; weight exactly limit prolazi, `+0.01 kg` odbija, unknown weight kad je limit → odbijanje; deaktivirani rack/site/room; promena statusa paralelno sa instalacijom; dva istovremena reservation API zahteva, jedan uspeva; rollback move; source=target; nepostojeći ili decommissioned asset; external asset lookup failure bez parcijalnog zapisa; tenant A/B read/write izolacija; idempotent retry; preporuka ne sme ignorisati site/zone status niti već potvrđenu buduću rezervaciju.

**Demo:** Formirati `42U`, 800 kg rack pod zonama `Z-IT`; `Asset-S1` 4U/120 kg; rezervisati `U11–14`, prikazati 42 vertikalna reda, fulfil + install, probati sudar i prekoračenje mase, premestiti u drugi rack i prikazati smanjenje/povećanje ukupnog zauzeća po zone/site; dodati buduću rezervaciju sa periodom, pregled preporučenih pozicija sa obrazloženjem raspodele težine. Tenant B preko poznatog ID-ja ne sme videti/otkazati rezervaciju Tenant A.

## 11. UI/UX — konkretni ekrani i očekivano ponašanje

**Navigacija:** `Sites` (lista + filter region/status) → `Site Detail` (kapacitet, facility/building, odgovorni, criticality, continuity plans) → `Building Detail` (rooms) → `Room Detail` (zone constraints, statuses) → `Zone Detail` (rack/asset inventory, access, aisles, planned expansions) → `Rack Detail` (U mapa, reservations, placements, suggested slots). `/my/rack-reservations` je odvojena tenant-safe strana i ne otvara globalni admin inventar.

**UI standard:** responzivna navigacija, jasna hijerarhijska breadcrumb putanja, prazna stanja različita od nedostupne integracije, skeleton/loading/error/retry, inline validaciona poruka, potvrda destruktivnih promena, tabularni prikaz i pretraga, dostupne forme/ARIA/tastatura, optimistička promena samo gde bezbedno, obaveštenje za 409/stale version sa refresh opcijom. Na `Rack Detail`, U1 je na dnu; zaseban tekstualni prikaz range-a za korisnike čitača ekrana; kontrast statusa nikad ne zavisi samo od boje. Ne praviti real-time dashboard ili 3D data center model.

**R1-01 region, criticality, continuity UI** su normalne forme/lista istorije; **R1-02 hot/cold aisle i controlled zone** su oznake + jasno vidljiv access scope i planirani prostor; **R1-03 buduće rezervacije** su UTC period sa prikazom u zoni korisnika i validacijom razlike, a algoritam rasporeda težine daje najviše nekoliko validnih predloga sa rezultatima i razlogom, bez „AI optimizacije“.

## 12. Test matrica i kvalitativni pragovi

| Nivo | Obavezno dokazati | Alat / cilj |
|---|---|---|
| Domain/unit | Site status, unique code policy, purpose compatibility, temperature/humidity, U overlap/range, kg, temporal window, heuristic | NUnit, brzi testovi bez baze |
| Application | Svaki user story happy/negative path; auth pre repo; business `Result` + error codes, no partial changes; unavailable port | NUnit/Moq/fakes, kontrolisan `TimeProvider` |
| Persistence integration | FK/index unique; clean migration; concurrent U claims; serializable/row-lock; move rollback; audit; global unique asset | Testcontainers PostgreSQL, pravi DB |
| API contract | v1 DTO/OpenAPI i problem shapes; R1-01→R1-02→R1-03 i Asset port positive/failure; accepted boundary | ASP.NET Core test host + JSON contract test |
| Security | anonymous/role denied, tenant A→B GET/modify/list id, no header spoofing; no auth from frontend | API integration test, minimum **jedan negativan cross-tenant test po tenant-aware use-case-u** |
| Frontend | Forms invalid states, capacity not available, row hierarchy, 409 conflict, access denied, keyboard semantics | Vitest/Testing Library |
| E2E | three sprint demos, final full vertical flow and tenant isolation | Playwright smoke against seeded local stack |
| Architecture | Domain no outward refs, Application no Database/Infra refs, ownership boundaries, no internal table reach | NUnit assembly reference tests (LoggerBlogger stil) + review |
| Regression | Barem jedan test za otkriveni bug/race, bez redosledno zavisnih testova | CI |

**Minimum za svaki story:** 1 uspešan + 1 negativan + 1 relevantan rubni slučaj automatizovano (gde ima smisla); 1 API/integration test za kritičan DB/security tok; UI test za vidljivu funkciju. Meriti korisnost coverage-a, **ne** juriti proizvoljnih 100%.

## 13. Simulirani Agile/Git/Boards proces

- **Backlog:** `PYXIS_R1_User_Stories.md` sadrži 24 standardne kartice, po 8 po sprintu. Jedan Tapiz Epic po celini (`R1-01`, `R1-02`, `R1-03`), story/task odgovarajućeg ID-a. Predložena statusna kolona: `BACKLOG → READY → IN PROGRESS → CODE REVIEW → VERIFY/QA → DONE`.
- **Svaki dan:** 10–15 min plan, implementacija vertikalnih use-case-ova, mala integracija, validacija i dnevni zapis u `docs/sprints/sprint-0X.md` (`plan`, `implemented`, `tested`, `blockers`, `actual evidence`, `simulated day`). Ne lažirati vreme.
- **Git:** `main` zaštićen; grane `feature/R101-US01-site-crud`, `feature/R102-US04-zone-limits`, `feature/R103-US03-rack-placement`; mali atomski commit-ovi oblika `feat(R1-03): enforce rack U overlap`; za bug test pre ispravke. PR uključuje story, AC, test izvod, DB migracije, screenshot kada je UI, tenant uticaj, cross-team ugovor, ADR.
- **PR review:** stvaran review članova tima kada postoje; agent ne sme sam sebi pripisati tuđu proveru ili simulirati potpis. U samostalnom demo modu dokumentovati `review pending`, ne označiti Done kao da je review obavljen. Cross-team contract PR traži potvrdu consumer-a ili eksplicitnu evidenciju zavisnosti.
- **Sprint granica:** svaki sprint `Planning → Development → Verification → Review → Retrospective`; završetak je **stvarno funkcionalan lokalni demo i prolazni automatizovani dokazi**, ne samo status board-a.
- **Simulirani plan kapaciteta:** 3 radna dana po celini su nastavni timebox, **nisu** garantovana inženjerska procena; plan podrazumeva paralelan tim (specifikacija govori o 6–10 članova). Ako jedna osoba/agent ne stigne, ne preskakati testove/security/extension, već otvoreno prijaviti stvarni status i nastavak; sve planirane stavke ostaju obavezne.

## 14. Definicija završenog sprinta i završnog proizvoda

Za svaki sprint označiti `DONE` tek kada važi SVE: (a) svi story acceptance kriterijumi, uključujući tri proširenja, provereni; (b) i API i React UI rade; (c) DB migracija iz prazne baze radi; (d) policy, tenant / role security i audit rade; (e) unit/application/integration/frontend i relevantni contract testovi prolaze; (f) lint/format/typecheck/build prolaze; (g) dokumentovani ugovori, ADR-i i negativni ishodi; (h) reproducibilan demo seed; (i) PR i stvarni review ili transparentno `pending` za stvarne timske radnje; (j) README/runbook, issues, poznata ograničenja ažurirani.

**Završna integracija (D9):** iz čistog clone-a pokrenuti sve, migrirati praznu bazu, importovati deterministički seed, proći tri sprint demo scenarija, dvostruku istovremenu rezervaciju, tenant A/B napad poznatim ID-jem, inaktivaciju roditelja, conflict move rollback, openapi contract check, screenshot UI-a i pokrenuti kompletan CI. Priložiti ishod u `docs/demos/s3.md`, ne samo tvrdnju da radi.

## 15. ADR odluke koje agent mora zapisati (kratko, max ~1 strana po ADR-u)

- `0001-modular-monolith.md`: 5 slojeva, tri funkcionalna modula, bez mikroservisa.
- `0002-tenant-vs-platform-ownership.md`: zašto site/zone/rack nisu tenant tablice; owner-scope za rezervacije, claims i auth granice.
- `0003-storage-schemas-and-concurrency.md`: jedan DbContext/više shema; transakcije/lock redosled za U i parent status.
- `0004-asset-contract-boundary.md`: R1-03 placement vs R1-04 asset lifecycle, demo adapter i fail-closed.
- `0005-time-units-and-reservations.md`: UTC, `[From,Until)`, U1 bottom, kg decimal, expired logic.
- `0006-extension-minimal-models.md`: geo region / continuity plan / aisles / expansion / heuristic bez nepotrebnog framework-a.

## 16. Rizici, neodređenosti i rešavanje bez blokiranja implementacije

| Tema | Izričita odluka za implementaciju / dokazaće se testom |
|---|---|
| `Building` vs `Facility` | razdvojene klase radi fizičke hijerarhije sa Slike 3; jedan building može biti u jednom facility-ju. |
| `ZoneCode` u R1-01 ključnim pojmovima | stvarni identitet zone pripada R1-02; R1-01 sme koristiti code u read DTO-u, ne poseduje zone tabelu. |
| R1-01 agregat bez R1-03 | `NotAvailable` umesto izmišljene nule; nakon D7 implementirati full agregat. |
| R1-02 oprema po zoni bez R1-04 | inventar postavljenih AssetRef preko R1-03 i označen status demo adaptera; ne izmišljati asset lifecycle. |
| R1-09 nije spreman | validirano JWT/OIDC uz odvojeni development-only test auth; ne praviti ceo Identity servis. |
| Proširenje „kontrolisane zone pristupa“ | aplikacione dozvole i audit izmena, ne fizički kontroler vrata (R1-19/23). |
| „Plan kontinuiteta“ | osnovni verzionisan plan + kontakti, koraci i status; ne kompletan DR engine R3-12. |
| „Optimalno raspoređivanje po težini“ | transparentno determinističko heurističko rangiranje U pozicija uz granice; ne optimizaciona biblioteka, ne tvrdnja globalnog optimuma. |
| R1-06 power budget primer iz §3.2 | pošto nije dodeljen R1-06, ne izmišljati napajanje; rezervisati `IPowerAdmissionPort` za kasniju integraciju, ne predstavljati samo prostor kao dokaz ukupne fizičke instalabilnosti. U Demo modu jasno navesti da provera napajanja/hlađenja nije integrisana. |
| R2-05 rezervacija compute resursa | ne mešati sa U pozicijama; `RackSpaceReservation` je drugi poslovni objekat. |
| 3 simulirana dana po celini | procesna simulacija, ne opravdanje za izostavljanje funkcija, falsifikovanje dokaza ili preterano automatizovani PR-review. |

## 17. Sledljivost specifikacije

- `R1-01` §7 ↔ R101-US01–US08 ↔ `Sites` Domain/Application/API/UI ↔ `tests/*Sites*` ↔ `docs/contracts/R1-01.md` ↔ sprint-01 demo.
- `R1-02` §7 ↔ R102-US01–US08 ↔ `Spaces` Domain/Application/API/UI ↔ `tests/*Spaces*` ↔ `docs/contracts/R1-02.md` ↔ sprint-02 demo.
- `R1-03` §7 ↔ R103-US01–US08 ↔ `Racks` Domain/Application/API/UI ↔ `tests/*Racks*` ↔ `docs/contracts/R1-03.md` ↔ sprint-03 demo.
- `SYS-CONV-01–10`: identifikatori, UTC, jedinice, stable errors, bounded pagination, tenant scope, contract versioning, idempotency, concurrency, module-owned persistence.
- `SYS-SEC-01–06`: autorizacija po operaciji, cross-tenant negativni test, audit privilegovanih promena, bez tajni, validacija input-a, bez data leakage.
- `SYS-OPS-01–07`: clean clone, migracije, demo seed, strukturisani logovi, kontrolisani simulator failure, vanjska konfiguracija, CI.
- `SYS-CONTRACT-01–06` i `SYS-DEP-01–05`: ugovori, owner/consumer, contract testovi, stub normalan + fail, kompatibilnost.

**Izlazni artefakti:** osnovni plan (ovaj dokument), agentova instrukcija `PYXIS_AGENTS.md`, 24 detaljna user story-ja `PYXIS_R1_User_Stories.md` i CSV backlog za Tapiz/import (kolone iz user stories). Nije implementiran programski kod; dokumenti služe kao precizan redosled rada.
