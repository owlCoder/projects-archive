# ADR0010 · raspored repozitorijuma i struktura use-case sloja

Implemented 2026-10-14 na zahtev vlasnika repozitorijuma; human architecture review PENDING. Zamenjuje raspored projekata iz plana (§ struktura repozitorijuma) i napomenu „kohezivni Models/Service/Interfaces fajlovi“ iz ADR0001. Ponašanje i javni HTTP ugovor nisu menjani.

## Kontekst

Slojevi su bili u `src/Pyxis.<Sloj>/`, a testovi u `tests/Pyxis.<Sloj>.Tests/`. Prefiks i `src` folder nisu nosili informaciju. Unutar slojeva je više tipova delilo jedan fajl (`Models.cs`, `Interfaces.cs`, `V1.cs`), tri servisa su pokrivala po ceo modul (`SitesService`, `SpacesService`, `RacksService`), `Program.cs` je sadržao kompoziciju, middleware i jedan endpoint sa poslovnom logikom, a kodovi grešaka, dozvole i audit akcije bili su string literali rasuti po kodu.

## Odluka

- Slojevi su u korenu: `Domain/`, `Contracts/`, `Application/`, `Database/`, `Infrastructure/`; API i web ostaju u `apps/`, testovi u `tests/<Sloj>.Tests/`. Projekat i folder nose ime sloja. `Directory.Build.props` postavlja `RootNamespace` i `AssemblyName` na `Pyxis.<Projekat>`, pa namespace-i, imena assembly-ja, migracije i `Pyxis.Api.dll` ostaju isti.
- Jedan javni tip po fajlu. Izuzetak su mali DTO zapisi u `Contracts/`, grupisani po modulu, i vrednosti ugovora u `Contracts/Vocabulary.cs`.
- Servisi su podeljeni po odgovornosti: Sites → `SitesService`, `RegionsService`, `SiteStructureService`, `SiteResponsibilitiesService`, `ContinuityPlansService`; Spaces → `RoomsService`, `ZonesService`, `ExpansionPlansService`; Racks → `RacksService`, `ReservationsService`, `PlacementsService`; Assets → `AssetsService`, `AssetLifecycleService`, `ComponentsService`, `RmaService`. Bool parametri `own` zamenjeni su zasebnim metodama (`Cancel`/`CancelOwn`, `Move`/`MoveOwn`).
- `UseCases` je jedino mesto gde se razrešava akter, proverava dozvola i otvara unit of work. Zajedničke provere pristupa su u `RackAccess` i `AssetAccess`.
- Pravila zauzeća rack-a (preklapanje U i vremena, rezervacije koje blokiraju trajni smeštaj, masa, smanjenje rack-a, rangiranje pozicija) prešla su iz application servisa u domenski `RackOccupancy`. Pravila role liste zone su u `ZoneAccessPolicy`.
- Bez magic stringova: `Domain/ErrorCodes.cs`, `Domain/Security/{Permissions,Roles}.cs`, `<Modul>Audit.cs` sa eksplicitnim `AuditScope` (ranije izveden iz sufiksa `-own` u imenu akcije), `Database/Persistence/UniqueConstraints.cs` za mapiranje unique indeksa na kod greške.
- `Program.cs` samo sastavlja aplikaciju; `apps/api/Composition/` drži podešavanja, auth i DI, `Http/` ProblemDetails i obradu grešaka, `Development/` seed i start komande. `GET /assets/placement-catalog` je sada use-case u `AssetsService`.
- Web: po jedan fajl za svaku stranicu u `features/*`, `shared/api/{client,hooks}`, `shared/auth/permissions`, `shared/forms/values` i po jedan modul za svaku `shared/ui` komponentu.

## Posledice

- Javni ugovor: iste rute i iste request/response šeme. Dve namerne razlike u OpenAPI dokumentu: odgovor `GET /api/me` ima imenovanu šemu `ActorDto` umesto anonimnog tipa (isti JSON), a 403/404/409/422/503 ProblemDetails odgovori su sada dokumentovani za sve `/api/v1` rute, ne samo za deo njih.
- Sva čitanja idu kroz `IUnitOfWork.Read` (jedan RepeatableRead snapshot); ranije je to važilo samo za deo upita. Validacije koje su se izvršavale neposredno pre otvaranja write transakcije sada se izvršavaju unutar nje; neuspeh i dalje ne ostavlja ni poslovni upis ni audit zapis.
- Kada zahtev istovremeno krši više pravila, redosled provera je na par mesta drugačiji: pristup fizičkoj lokaciji asset-a proverava se pre stanja komponenti, a validacija nove komponente pre provere zauzetog slota. Kodovi grešaka pojedinačnih pravila su isti. Poruka za `RACK_ENTITLEMENT_DENIED` i `ZONE_PURPOSE_INCOMPATIBLE` je ujednačena; klijenti se oslanjaju na kod, ne na tekst.
- Migracije nisu menjane; EF model je identičan snapshot-u (integracioni testovi primenjuju sve migracije na praznu bazu).
- Implementacija repozitorijuma je i dalje jedna po modulu, ali je interfejs podeljen na uže uloge (`IRackStore`, `IReservationStore`, `IPlacementStore`; `ISiteStore`, `IRegionStore`, `ISiteStructureStore`, `ISiteGovernanceStore`; `IAssetStore`, `IComponentStore`, `IRmaStore`). Saradnik kome treba jedna uloga zavisi samo od nje; `I<Modul>Repository` ih objedinjuje za servise kojima treba više. `ISpacesRepository` je ostao celovit jer ga svaki potrošač koristi gotovo u celini.
- `RackPage` i `AssetPage` su razložene na panele i tabove (`PlacementsPanel`, `ReservationsPanel`, `SuggestionsPanel`, `RackDetailsPanel`; `AssetTabs`, `LifecycleTab`, `ComponentsTab`, `RmaTab`, `HistoryTab`). Svaki deo drži svoj upit i stanje stranice, pa se broj stranice i izračunati predlozi resetuju kada se deo ponovo montira (promena taba ili trenutka prikaza).
- Skripte u `scripts/dev` su prepisane u funkcije sa `main()` i zajedničkim modulima `env.py` i `services.py`; komande i redosled provera su isti.
- Sprint dnevnici u `docs/sprints/` i plan navode stare putanje (`src/Pyxis.*`) jer beleže stanje u trenutku rada; nisu prepravljani.
