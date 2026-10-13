# AGENTS.md — obavezna uputstva implementacionom agentu za PYXIS R1

## Tvoj mandat

Implementiraj **ceo** scope R1-01, R1-02 i R1-03 naveden u `PYXIS_R1_Implementacioni_Plan.md` i `PYXIS_R1_User_Stories.md`, uključujući **svih devet** „mogućih proširenja“. Ovo je kodni zadatak sa stvarnim izvornim fajlovima, testovima, migracijama, UI-jem i dokumentacijom. Radi u **jednom monorepo-u**, sa tri **simulirana** sprinta po tri dana; svaki sprint = jedna funkcionalna celina. Nisu dozvoljeni mock UI kao zamena za implementaciju, test pass bez stvarnog izvršavanja, niti „DONE“ dok bilo koji acceptance kriterijum nedostaje.

## Izvori autoriteta

1. `ERS_Projektna_Specifikacija.md`, naročito §2.2 / Slika 2, §3, §5, §7 / R1-01–03, §10–11; za izričite poslovne zahteve ona ima prednost.
2. `PYXIS_R1_Implementacioni_Plan.md` daje implementacioni dizajn, raspored, contracts, granične slučajeve, kontrolne tačke.
3. `PYXIS_R1_User_Stories.md` definiše **24 obavezne kartice** i njihove acceptance kriterijume. `PYXIS_R1_Tapiz_Backlog.csv` je export za board.
4. `02 Logger Blogger(1).zip` je **strukturni primer**, ne kod za kopiranje: slojevi `Domain`, `Application`, `Database`, `Infrastructure`, `Presentation`, `Tests`, `Result/AppError`, `LayeringTests`, composition root.

Ako specifikacija ćuti, izaberi najmanje složeno rešenje koje čuva sve invarijante i dokumentuj samo važne odluke u kratkom ADR-u. Ne izmišljaj funkcionalnosti drugih celina.

## Redosled rada — nikad preskakati

1. **Inspect:** otvori specifikaciju + referentni arhiv, proveri `dotnet --info`, `node --version`, `npm --version`; pri inicijalizaciji proveri najnovije **stabilne kompatibilne** npm/NuGet pakete, peer/engine zahtev i security advisories. Zapiši verzije u lockfile-u, central NuGet props i `docs/architecture/dependencies.md`. Ne koristi beta i ne oslanjaj se na neograničeni `latest` tokom CI.
2. **Scaffold:** .NET 10 Web API + Domain/Application/Database/Infrastructure/Contracts + test projects; React/Vite/TS strict; Docker Postgres; migrations/seed; lint/CI; documented quickstart. Kreiraj tačne putanje iz plana ili zabeleži minimalno odstupanje ADR-om. One physical DB, modular schemas, explicit ports.
3. **Write acceptance tests first where practical**, zatim implementiraj use-case vertikalno: Domain → Application (policy/errors/ports) → Database/Infrastructure → API/contract → React/UI → API/DB/security/React test → docs/demo. Jedna kartica nije gotova kada postoji samo kontroler ili forma.
4. **Sprint 1 D1–D3:** kompletan R101-US01…US08; regioni, kritičnost i continuity plans su takođe obavezni. Napravi demo, test, retrospective i stvarnu PR/evidence evidenciju.
5. **Sprint 2 D4–D6:** kompletan R102-US01…US08; hot/cold aisle, controlled zones i expansion plans su takođe obavezni. Regresija R1-01 mora proći.
6. **Sprint 3 D7–D9:** kompletan R103-US01…US08; rack U grafika, future reservations i weight-placement suggestions su takođe obavezni. Proveri end-to-end aggregations u R1-01/02 i race/tenant testove.
7. **Finish:** build + test + API contract + migration from empty DB + seeded three-sprint demo + E2E + review status, dokumentacija; navedi neimplementirano ako bilo šta zaista nedostaje umesto da pretvaraš da radi.

## Pravila arhitekture i Clean Code

- `Domain`: poslovne invarijante, entiteti/value objects, state transitions; nikada EF/HTTP/ILogger/React/JSON SDK.
- `Application`: use-case orchestration, authorization checks **na serveru**, poslovni rezultati/greške, ports/interfaces; nikada referenca na Infrastructure/Database/API.
- `Database`: EF model/config, repozitorijumi, transakcije, locking i migrations za vlasničku schemu.
- `Infrastructure`: JWT/OIDC adapter, audit sink/outbox, asset/identity integration i development test adapteri.
- `API/Presentation`: validacija transportnih DTO-a, endpoint mapping, DI composition root, ProblemDetails/OpenAPI; bez poslovnih pravila u controller/endpoint-u.
- `React`: feature-based folderi (`sites`, `spaces`, `racks`) i mali `shared` za generičke UI stvari; komponenta ne predstavlja security boundary.
- Primenjuj SOLID pragmatično: mala kohezivna klasa, interface tamo gde je stvarna granica ili test seam; bez generičkih repository/mediator/mapper framework-a bez razloga. Imena jasna, funkcije fokusirane, nema magic string/error code slučajnosti. Testovi za business rules. Bez viška komentara; komentar objašnjava **zašto**, ne prepisuje očigledno **šta**.
- C# nullable enabled, `async` za IO, cancellation token do persistence-a, no swallowed exceptions, `TimeProvider`/clock za UTC, `decimal` za masu/temp; TS `strict`, `noUncheckedIndexedAccess` gde kompatibilno. `Result<T>` sa jasnim success/failure invariantom, bez nullable fallback objekata kao lažnih uspesnih vrednosti.

## Multi-tenant i najvažniji rizici — obavezno

- Site/facility/building/room/zone/rack su **shared platform resources**; ne dodaj automatski TenantId u njihove tabele. Tenant-specific rezervacija je `OwnerScope=Tenant` + `TenantId` iz verifikovanog principal-a, nikada slobodnog header/body parametra. Admin ima eksplicitno infrastrukturno pravo; tenant nema admin inventar po default-u.
- Svaki use-case, uključujući `GET/list`, proverava principal scope i ownership, plus ancestry ako čita child. Poznavanje tuđeg ID-ja nije dozvola. Negativni testovi moraju zaista pokušati cross-tenant GET/cancel/fulfil/list i proveriti da se ne otkrivaju tuđe vrednosti.
- R1-08/09 nisu deo zadatka: korišćenje standardne konfigurabilne JWT verifikacije za deployment, development-only test auth i eksplicitni identity ports; ako pravi Identity sistem ne postoji, ne lažiraj produkcionu autentikaciju. Production bez validnog auth config-a **fail-closed**.
- R1-04 nije deo zadatka: `AssetPlacementContract` sa poznatom visinom/masom/statusom i demo adapter pozitivnog/negativnog ishoda. R1-03 modeluje fizičku poziciju, ne kompletan lifecycle opreme.
- Pravila statusa: zatvoren site/inactive room/inactive rack → zabrana novog rack-a/rezervacije/install-a; već postojeći resursi ostaju sledljivi. Promena zone purpose proverava postojeće asset-e ili odbija ako lookup nije dostupan.
- U opseg je **1-based od dna**; cap i intervali moraju biti validni, nema preklapanja; `WeightLimitKg` kada postoji mora biti ispoštovan, nepoznata težina u takvom rack-u nije dozvoljena. Move radi atomarno, jedan asset je samo na jednom mestu.
- Dva konkurentna zahteva ne smeju uspešno zauzeti isti U; Site/Room status i Rack lock se proveravaju u **istoj kritičnoj sekciji**; zaključavati parent/rack po determinističkom redosledu ili dokazati ekvivalentno rešenje. Testcontainers integration test race-a je obavezan.
- Vremenski intervali `[FromUtc,UntilUtc)` u UTC, eksplicitno `DataCompleteness` za eventualno nedostupan agregat; nema „0“ tamo gde se zapravo ne zna.
- Sve admin promene auditovati uz actor, scope, UTC, correlation; tajne se ne loguju. Backend error code stabilan, UI ne parsira tekst. PageSize bounded, nema hard-coded credentials/secrets.

## Dnevnik rada (simulacija, ali bez fabriciranja dokaza)

Za svaki `D1..D9` vodi u `docs/sprints/sprint-XX.md` sledeće:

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

Ne menjaj stvarne Git commit timestamps i ne izmišljaj reviewere/snimke ekrana. Simulirani dan je **labela za proces**, ne forenzički dokaz datuma. Svaki sprint ima Planning, Review i Retro sa pravim rezultatima.

## Minimalni test set koji mora da ostane zelen

- `dotnet build`, `dotnet test`, `dotnet format --verify-no-changes`.
- `npm ci`, lint, typecheck, Vitest, Vite production build.
- DB clean migration i seed (idempotent), Postgres integration testovi, WebApplicationFactory/contract testovi.
- React Playwright E2E `site→building→room→zone→rack→reserve→install→move→capacity` i test za `Tenant B ne pristupa Tenant A reservation`.
- R103 konkurentni U overlap; transaction rollback; site close/room inactive/rack inactive; opseg/masa/future window boundary; request-level role checks.
- R101 region + criticality + continuity; R102 hot/cold aisle + restricted zone + planning; R103 layout + future + heuristic predlog, i svaki ima UI i bar jedan test.

## Kada prijaviš završetak

Pokaži listu **stvarno** implementiranih story-ja (Core/Extension), sa URL rutama, test komandama i rezultatima, brojem otvorenih bugova, ugovorima i finalnim demo uputstvom. Ako nema realnog code review-a, to jasno prijavi. Nikada ne tvrdi da je rad završen samo zato što je ovaj plan generisan.
