# AGENTS.md — uputstva za rad na PYXIS repozitorijumu

PYXIS je modularni monolit za evidenciju data centar infrastrukture (FTN, Elementi razvoja softvera). Implementirane su celine **R1-01** lokacije i objekti, **R1-02** prostorije i zone, **R1-03** rack kapacitet i **R1-04** životni ciklus IT opreme. Ovaj fajl važi za svakog agenta i saradnika koji menja kod.

## Opseg

- U opsegu: R1-01 – R1-04, sa svim karticama iz `docs/stories/`.
- Van opsega: R1-08/09 (pun IAM i produkcioni login), napajanje i hlađenje. Za njih postoje samo eksplicitni portovi i development adapteri; ne lažiraj produkcionu implementaciju i ne izmišljaj funkcionalnosti drugih celina.
- Ako specifikacija ćuti, izaberi najmanje složeno rešenje koje čuva sve invarijante i zabeleži važnu odluku kratkim ADR-om u `docs/adr/`.

## Izvori autoriteta

1. `docs/source/ERS_Projektna_Specifikacija.md` — poslovni zahtevi; kod izričitog zahteva ima prednost.
2. `docs/plans/PYXIS_R1_Implementacioni_Plan.md` i `docs/plans/R1-04-Implementation.md` — dizajn, ugovori, granični slučajevi.
3. `docs/stories/PYXIS_R1_User_Stories.md` i `docs/stories/PYXIS_R104_User_Stories.md` — kartice i acceptance kriterijumi.
4. `docs/adr/` — donete odluke; novija odluka zamenjuje stariju i plan (koren projekata je u ADR 0012, unutrašnji raspored u ADR 0013).

## Struktura repozitorijuma

| Putanja | Sadržaj |
|---|---|
| `src/Domain/` | `Models/`, `Enums/`, `ValueObjects/`, `Rules/` po modulima; `Exceptions/`, `Security/`, zajednički validatori i kodovi grešaka u `Shared/` |
| `src/Contracts/` | DTO zapisi u `{Sites,Spaces,Racks,Assets}/`, snapshot ugovori u `Integration/`, `Interfaces/`, zajednički DTO-i i vrednosti u `Shared/` |
| `src/Application/` | `Interfaces/` po ulozi i modulu; implementacije u `Services/`, `Policies/`, `Queries/`, `Integrations/`; `Authorization/`, `Mappings/`, `Extensions/`, `Auditing/`, `Shared/` |
| `src/Database/` | `Repositories/` i `Configurations/` po modulu, `Models/Auditing/`, `Auditing/`, `Queries/`, `Persistence/`, neizmenjene `Migrations/` |
| `src/Infrastructure/` | `Authentication/{Claims,Development}/`, `Integrations/{Assets,Identity,Reservations}/`, `Auditing/` |
| `src/apps/api/` | Composition root (`Composition/`), endpoint mapiranja (`Endpoints/`), ProblemDetails (`Http/`), seed (`Development/`) |
| `src/apps/web/` | React/Vite/TypeScript: `src/features/{sites,spaces,racks,assets}`, `src/shared/{api,auth,forms,ui}`, `e2e/` |
| `tests/` | `Domain.Tests`, `Application.Tests`, `Contracts.Tests`, `Architecture.Tests`, `Integration.Tests` |
| `scripts/dev/` | Lokalno pokretanje, provere, generisanje ugovora, review |
| `docs/` | Specifikacija, planovi, kartice, ADR, ugovori, sprint dnevnici, verifikacija |

Projekti i folderi nose samo ime sloja (`Domain`, `Application`…). Assembly i namespace zadržavaju prefiks proizvoda (`Pyxis.Domain`…); to postavlja `Directory.Build.props`, ne pojedinačni `.csproj`.
Folder označava ulogu tipa, a postojeći namespace logički modul (npr. `Pyxis.Application.Sites` za interfejse i servise tog modula). Samo premeštanje fajla ne menja namespace; posebno čuvaj identitete EF entiteta i DTO-a. Primeri i ceo raspored su u [mapi](docs/architecture/module-map.md) i [ADR0013](docs/adr/0013-role-based-folders.md).

## Komande

```sh
python3 scripts/dev/setup.py            # lokalna .env konfiguracija, bez tajni u Git-u
python3 scripts/dev/run.py start        # Postgres + migracije + demo + API 5031 + web 5173
python3 scripts/dev/check.py fast       # format, unit/arhitekturni testovi, lint, typecheck, Vitest
python3 scripts/dev/check.py full       # sve gore + build, integracioni testovi, advisories, Playwright E2E
python3 scripts/dev/with_env.py dotnet ef migrations add <Naziv> --project src/Database --startup-project src/apps/api
python3 scripts/dev/generate_contracts.py   # OpenAPI snapshot + TypeScript tipovi iz pokrenutog API-ja
```

Pre tvrdnje da nešto radi pokreni `check.py fast`; za izmene perzistencije, ugovora ili integracija `check.py full`. Verzije paketa su zaključane (`Directory.Packages.props`, lockfile-ovi); bez beta verzija i bez neograničenog `latest`.

## Redosled rada

1. **Pročitaj** karticu, relevantni deo plana i postojeći kod modula.
2. **Napiši acceptance test** gde je praktično, pa implementiraj vertikalno: Domain → Application → Database/Infrastructure → API/ugovor → React → testovi → dokumentacija.
3. Kartica nije gotova dok postoji samo kontroler ili forma. Mock UI nije zamena za implementaciju, a test „prolazi“ samo ako je stvarno izvršen.
4. Promenu javnog DTO-a prati regenerisan `docs/contracts/openapi-v1.json` i `src/apps/web/src/shared/api/contracts.ts`.

## Arhitektura

- **Domain** — poslovne invarijante i prelazi stanja. Nikada EF, HTTP, logger, JSON ili referenca na drugi sloj.
- **Application** — orkestracija use-case-a, autorizacija **na serveru**, poslovne greške, portovi. Referencira samo `Domain` i `Contracts`.
- **Database** — EF konfiguracija, repozitorijumi, transakcije, zaključavanje, migracije. Već primenjene migracije se ne menjaju.
- **Infrastructure** — adapteri portova (auth, audit, integracije). Ne referencira `Database` ni `src/apps/api`.
- **src/apps/api** — transport: mapiranje ruta, DI, ProblemDetails/OpenAPI. Bez poslovnih pravila u endpoint-u.
- **src/apps/web** — feature folderi i mali `shared`. Komponenta nikada nije security boundary; UI samo sakriva ono što bi server ionako odbio.

Jedna fizička baza, po jedna schema za svaki modul. Modul ne čita tuđe tabele: informacije iz drugog modula dobija kroz njegov port (`ISiteOperationalPolicy`, `IZonePlacementPolicy`, `IAssetCatalogPort`, `IPhysicalAssetLocations`, `IAssetPlacementLifecycle`). `tests/Architecture.Tests` čuva smer zavisnosti slojeva.

### Konvencije koda

- Jedan javni tip po fajlu, imenovan po tipu; mali srodni DTO zapisi mogu biti grupisani po modulu u `src/Contracts/`.
- Interfejsi imaju zasebne fajlove isključivo u `Interfaces/`; ne mešaj ih sa implementacijama ili DTO zapisima. U Application sloju biraj podfolder prema ulozi (`Repositories`, `Integrations`, `Policies`, `Security`, `Persistence`, `Auditing`), pa modul gde postoji. Domenske entitete, enum tipove, value objekte i pravila smeštaj u odgovarajuće zasebne foldere.
- Svaki use-case ide kroz `UseCases` (`Read`, `Write`, `ReadOwn`, `WriteOwn`): tu se razrešava akter, proverava dozvola i otvara unit of work. Servis ne poziva `IUnitOfWork` niti `IActorContext` mimo toga bez razloga.
- Servis ima jednu odgovornost (npr. `ReservationsService`, `PlacementsService`); ne dodaji metode u postojeći servis samo zato što je „u istom modulu“. Bez bool parametara koji menjaju ponašanje — napravi dve metode.
- Bez magic stringova: kodovi grešaka su u `src/Domain/Shared/ErrorCodes.cs`, dozvole i role u `src/Domain/Security/`, audit akcije u `src/Application/Auditing/Actions/<Modul>/<Modul>Audit.cs`, vrednosti koje vide klijenti u `src/Contracts/Shared/Vocabulary.cs`. Kod greške je stabilan ugovor; UI nikada ne parsira tekst poruke.
- `Result<T>` je ili uspeh sa ne-null vrednošću ili greška; nema nullable „lažnih uspeha“. `AppFault`/`RuleViolation` se u `Result` pretvaraju samo u `Flow.Run`.
- C#: nullable uključen, `async` za IO, `CancellationToken` do perzistencije, bez progutanih izuzetaka, vreme kroz `TimeProvider` u UTC, `decimal` za masu i temperaturu. TypeScript: `strict` i `noUncheckedIndexedAccess`.
- SOLID pragmatično: interfejs samo na stvarnoj granici ili test seam-u; bez generičkih repository/mediator/mapper framework-a.
- Komentar objašnjava **zašto** (invarijantu, kompromis, bezbednosni razlog), nikada ne prepričava šta kod radi.

## Multi-tenant i poslovne invarijante

- Site, facility, building, room, zone i rack su **deljeni resursi platforme** i nemaju `TenantId`. Tenant poseduje rezervaciju: `OwnerScope=Tenant` + `TenantId` iz verifikovanog principal-a, nikada iz header-a ili tela zahteva. Tenant po default-u nema administrativni inventar.
- Svaki use-case, uključujući `GET` i liste, proverava dozvolu, vlasništvo i roditeljski lanac. Poznavanje tuđeg ID-ja nije dozvola; tuđ resurs se ne razlikuje od nepostojećeg. Vlasništvo je deo upita (`OwnReservation`), ne naknadna provera.
- Production bez validne `Auth:Authority`/`Auth:Audience` konfiguracije ne startuje (**fail-closed**). Development auth traži i Development okruženje i eksplicitan flag.
- Zatvoren site, neaktivna prostorija ili neaktivan rack zabranjuju novi rack, rezervaciju i instalaciju; postojeći resursi ostaju sledljivi. Promena namene zone proverava postojeću opremu i odbija upis kada inventar nije dostupan.
- U pozicije su **1-based od dna**; opsezi moraju stati u rack i ne smeju se preklapati. Kada postoji `WeightLimitKg`, mora biti ispoštovan, a oprema nepoznate mase nije dozvoljena. Premeštanje je atomsko; jedan asset je uvek na najviše jednom mestu.
- Dva konkurentna zahteva ne smeju zauzeti isti U. Status roditelja i zauzeće proveravaju se u **istoj kritičnoj sekciji** (`UnitOfWork.Write` pod transakcionom bravom); unique indeksi su poslednja linija odbrane.
- Vremenski intervali su `[FromUtc, UntilUtc)` u UTC. Nedostupan agregat se prijavljuje kroz `DataCompleteness` i `null`; nikada „0“ tamo gde se vrednost ne zna.
- Svaka promena se audituje u istoj transakciji: akter, scope, UTC, correlation. Tajne se ne loguju i ne commit-uju. `PageSize` je ograničen.

## Testovi koji moraju ostati zeleni

- `dotnet build`, `dotnet test`, `dotnet format --verify-no-changes`.
- `npm ci`, Prettier, lint, typecheck, Vitest, Vite production build.
- Čista migracija prazne baze i idempotentan seed; Postgres (Testcontainers) integracioni i `WebApplicationFactory` testovi.
- Playwright E2E `site → building → room → zone → rack → reserve → install → move → capacity` i „Tenant B ne pristupa rezervaciji Tenant A“.
- Konkurentni U overlap, rollback transakcije, zatvoren site / neaktivna prostorija / neaktivan rack, granice opsega, mase i vremenskog prozora, provera dozvola na nivou zahteva.
- Negativni cross-tenant testovi moraju zaista pokušati `GET`/`cancel`/`fulfil`/`list` i potvrditi da se tuđe vrednosti ne otkrivaju.
- Nova poslovna pravila dobijaju test; test se ne slabi da bi prošao.

## Dokazi i dokumentacija

- Ne fabrikuj dokaze: bez izmišljenih reviewer-a, snimaka ekrana, rezultata testova ili Git timestamp-ova. Ono što nije urađeno ili provereno označi kao `PENDING`.
- Stvarno izvršene komande i rezultate upiši u `docs/testing/verification.md`; AI review nije ljudsko odobrenje.
- Rad na novoj celini vodi se u `docs/sprints/` po šablonu ispod. Simulirani dan je labela procesa, ne forenzički datum.

```md
### Dn — simulirani sprint dan
- Planirane story kartice: ...
- Realno izmenjeni fajlovi: ...
- Implementirano ponašanje: ...
- Pokrenute komande/testovi i rezultati: ...
- Otkriveni bugovi i test reprodukcija: ...
- PR / stvarni reviewer / rezultat (ili PENDING): ...
- Integracije/ugovori/ADR koji su menjani: ...
- Otvoreni rizici i dug bez prikrivanja: ...
```

## Prijava završetka

Navedi šta je stvarno urađeno, test komande sa rezultatima, promenjene ugovore, broj otvorenih bugova i sve što nedostaje ili nije provereno. Ako nema ljudskog code review-a, reci to jasno. Nikada ne tvrdi da je rad završen dok bilo koji acceptance kriterijum nedostaje.
