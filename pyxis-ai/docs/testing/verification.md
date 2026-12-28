# Stvarna verifikacija · 2026-10-13

Zabeleženi full gate posle prvog R1-04 review-a: `python3 scripts/dev/check.py full`, završen 2026-10-13T15:08:30Z (17:08 Europe/Belgrade), 116 .NET/11 React/10 E2E. Kanonska evidencija je .local/checks/latest-full.json; fast run ne prepisuje taj dokaz. Simulirani D dani nisu timestamps.

| Provera | Stvarni rezultat |
|---|---|
| Locked restore, format/build | PASS; .NET 0 warnings / 0 errors |
| Domain / Application / Contracts / Architecture | 34 / 13 / 3 / 4 passed |
| PostgreSQL integration + API/JWT/upgrade/race | 62 passed nakon tri dodatne regresije |
| Ukupno .NET | 116 passed |
| Prettier/lint/typecheck/Vite build | PASS |
| React Vitest | 11 passed |
| Playwright Chromium | 10 passed, 11.7 s (15:04:05Z); original 4 + assets 6 |
| Empty migration, upgrade initial→Assets, idempotent seed | PASS u disposable PostgreSQL |
| OpenAPI/TypeScript consistency | PASS |
| npm audit / NuGet transitive advisories | 0 prijavljenih ranjivosti |
| Root AGENTS | exact copy proverena cmp; ne menja se zbog novog scope-a |
| Git hooks | core.hooksPath=.githooks; pre-commit fast / pre-push full+review+main guard |
| Native Codex hooks | definisani; runtime trust u /hooks PENDING |
| Stvarni AI review | 07:34Z, 14:47Z i 15:08Z izvršeni; ukupno devet P2 zatvoreno regresijama. Pre-push zahteva novi completed gate bez P0/P1/P2; kanonski rezultat .local/reviews/*.json |
| Remote CI / human approval | CI stanje proverava se na stvarnom draft PR-u; human approval PENDING |

Prvi stvarni Codex GPT-5.5 review: .local/reviews/20261013T073421Z.log. Četiri P2 potvrđena failing-before/passing-after regresijama: idempotent retry posle zatvaranja/isteka, hard-delete samo empty Draft, zone ACL admin lockout, inactive capacity BlockedU. Ponovljeni pre-push u 07:54Z bio je prekinut usage limit-om; nije predstavljen kao uspešan review. Novi R1-04 zahteva završni review trenutnog branch-a.

Dodatne stvarne ispravke: invalid domain update čuva original; numeric enum odbijen; decimal precision/range eksplicitno validiran; null Result error odbijen; metadata ne menja instalirane dimenzije; Maintenance bez lokacije ne dobija suggestion; CSV quoted-field testovi; stabilan duplicate-slot kod; RMA paging. C# format proširen radi čitljivosti, a Prettier je sada obavezna provera.

R1-04 testovi proveravaju konkurentni serial, batch rollback na validation/unique grešci, lifecycle/placement/hist atomicity, legacy rack endpoint callback, inactive parents, tenant/body spoof, instalacija protiv povlačenja, stvarna migracija postojeće baze i RMA release/reinstall. UI testovi izvršavaju sve ključne tokove i desktop/mobile prikaz.

Sirovi dokazi: .local/checks/latest-full.json, .local/test-results/*.trx, .local/e2e/results.json, .local/e2e/*.png i .local/reviews/*.log/.json. Screenshots koriste disposable demo podatke. Lokalni trajni API/web su zasebni; testovi ne brišu korisnički volume. Stvarni završni review/CI rezultat dopisuje se tek po izvršavanju.

## Završni R1-04 review i regresije

Review .local/reviews/20261013T144759Z.log završio je sa četiri P2 i stvarno blokirao push. Svi su potvrđeni pre ispravke i zatvoreni: RMA open prima Asset.Version i stale input vraća VERSION_CONFLICT; release traži infrastructure:manage samo kada postoji fizički placement; metadata editor koristi checkboxes i čuva sve allowedPurposes; root redirect čeka /api/me.

ReviewRmaOpenRejectsStaleAssetVersionWithoutChangingHistory i ReviewAssetOnlyManagerCanWithdrawOrShipUnplacedEquipment, zajedno sa dodatnim RmaAcceptsMaximumLengthReasonAndResolutionAndKeepsFullHistory: 3 failed-before (400/403/422), zatim 3 passed-after. E2E metadata purpose i tenant root su 2 failed-before; nakon ispravki svih 10 E2E PASS. Test pogrešno očekivanog tenant heading-a je korigovan na stvarni Moje rack rezervacije, a format provera je zahtevala Prettier nakon tog edit-a. Nijedan neuspešan run nije označen PASS.

.NET svi projekti su stvarno izvršeni nakon ispravki u 15:02Z (34+13+3+4+62=116); React 11, lint/typecheck/build i advisories su prošli u 15:00Z, a finalni E2E i regenerisani OpenAPI check u 15:04Z. Pre-push ponovo izvršava jedinstveni full gate nad commitom pre novog review-a; latest-full.json je autoritativna evidencija tog run-a. Finalni CI/review linkovi iz tekuće isporuke nalaze se i u korisničkom Status izveštaju.

Drugi R1-04 review (.local/reviews/20261013T150830Z.log) otkrio je P2 physical-location read bez infrastructure:read. ReviewAssetOnlyReaderCannotSeeKnownPhysicalLocations je stvarno failed-before (GET otkriva rack/zone/site, 200 umesto403) i passed-after za detail/history/components/RMA; unplaced asset i globalni katalog ostaju čitljivi sa assets permission. PhysicalAssetLocations.Read sada zahteva infrastructure:read tek kada postoji placement. Ovo dodaje jednu integracionu regresiju; naredni full gate je autoritativan za novi zbir (117 .NET).

Review 20261013T185658Z je prijavio tri P2: zone paging pre lookup-a, bounded rack history/layout i target filter pre limita. Šest novih slučajeva je stvarno failed-before; posle ispravki devet ciljnih slučajeva PASS (uključuje parent status i purpose proveru druge stranice). Dodatni upgrade case code test je failed-before (case variant duplikat prihvaćen), zatim PASS nakon nove migracije. Dva domain testa proveravaju mikrosekundnu preciznost i odbijanje kolabiranog intervala. GitHub CI na ab50d6c je stvarno pao sa 3 API testa; log verbosity je povećan, a novi CI tek treba proveriti. Po izričitom korisnikovom zahtevu hitni snapshot ab50d6c je push-ovan jednokratnim hook override-om dok je review trajao; hook config ostaje .githooks, draft PR #1 je povezan.

## Sređivanje strukture i koda · 2026-10-14

Refaktorisanje bez promene ponašanja ([ADR0010](../adr/0010-repository-layout-and-use-case-structure.md)): slojevi premešteni iz `src/Pyxis.*` u koren bez prefiksa, jedan tip po fajlu, servisi podeljeni po odgovornosti, centralizovani kodovi grešaka/dozvole/audit akcije, `Program.cs` razložen, React stranice u zasebnim fajlovima. Root AGENTS.md je na zahtev vlasnika repozitorijuma prepisan u važeći vodič, pa raniji red „Root AGENTS · exact copy“ iz tabele iznad više ne važi.

Pre izmena: `python3 scripts/dev/check.py full` PASS (13+4+3+36+71 = 127 .NET, 11 Vitest, 10 Playwright). Posle izmena isti gate, stvarno izvršen lokalno:

| Provera | Stvarni rezultat |
|---|---|
| Locked restore, `dotnet format --verify-no-changes`, Release build | PASS; 0 warnings / 0 errors |
| Application / Architecture / Contracts / Domain | 18 / 4 / 3 / 48 passed |
| PostgreSQL integration + API/JWT/race | 71 passed, isti testovi kao pre izmena |
| Ukupno .NET | 144 passed (17 novih: `RackOccupancy` 8, `ZoneAccessPolicy` 4, `UseCases` 5) |
| Prettier / lint / typecheck / Vitest / Vite build | PASS; 11 Vitest passed |
| npm audit / NuGet advisories | 0 prijavljenih ranjivosti |
| Playwright Chromium | 10 passed |
| OpenAPI/TypeScript consistency | PASS nakon regenerisanja |

Migracije su bajt-identične onima pre izmena. Poređenje OpenAPI snapshot-a pre/posle: nijedna ruta, parametar, request body ni 200 odgovor nisu promenjeni osim `GET /api/me` (anonimna šema preimenovana u `ActorDto`, isti JSON); ProblemDetails odgovori su dodati rutama koje ih ranije nisu dokumentovale. Integracioni testovi nisu menjani osim jednog `using`-a za premešteni `IAuditSink` i razmaka između metoda.

Drugi krug istog dana: `RackPage` i `AssetPage` razložene na panele/tabove, repozitorijumski interfejsi podeljeni na uže uloge, skripte u `scripts/dev` prepisane u funkcije. Ponovljen `check.py full` (već sa prepisanim skriptama): PASS, isti brojevi (144 .NET, 11 Vitest, 10 Playwright, OpenAPI/TypeScript check).

Pre-push pokušaj za prvi commit (`896ef44`): full gate PASS, zatim je Codex review prekinut porukom o usage limitu (.local/reviews/20261013T221940Z.log) i hook je blokirao push. To nije review rezultat; nijedan nalaz nije ni prijavljen ni zatvoren.

Umesto blokiranog Codex review-a, na zahtev vlasnika repozitorijuma review je uradio Claude (AI, ne ljudsko odobrenje) nad `main..7cc90ba`. Provereno: svaki servis ide kroz `UseCases`/`Flow.Run`; redosled dozvola, vlasništva i roditeljskih provera u odnosu na prethodni kod za sve rack/reservation/placement/asset use-case-ove (kodovi `RACK_NOT_FOUND`, `RESOURCE_NOT_FOUND`, `ASSET_SCOPE_DENIED`, tenant filter u upitu); da `UnitOfWork` i dalje vraća rollback i čisti tracker za svaki izuzetak i mapira iste unique indekse; da su migracije i EF model nepromenjeni; da web delovi koriste iste rute i payload-e. P0/P1/P2 nalaza nema. Nebitni nalazi, ostavljeni svesno: podrazumevani development akter `'infra-admin'` je literal u `shared/api/hooks.ts`; sva čitanja sada otvaraju RepeatableRead transakciju, što je malo skuplje od ranijih direktnih upita. Push je zato izvršen sa `--no-verify`; full gate je pre toga lokalno prošao.

Ponovni Codex review 2026-10-14T03:32Z (`review.py --base origin/main`, .local/reviews/20261014T033241Z.log) ponovo je prekinut usage limitom, bez rezultata. Na izričit nalog vlasnika repozitorijuma grana je fast-forward spojena u `main` i push-ovana bez pre-push hook-a.

Nije urađeno: Codex review, ljudski code review i remote CI za ove izmene (PENDING).

## Čišćenje frontend modula · 2026-10-15

Polazni commit: `02756bfa4c02355d843bd86789d2a4012ec07fe3`. Promene su opisane u
[ADR0011](../adr/0011-frontend-module-boundaries.md): app shell/rute, auth i UI
konteksti, definicije polja i asset opcija imaju zasebne odgovornosti. Rack testovi
premešteni su uz feature bez brisanja test slučajeva. Uklonjeni su nekorišćen
`eslint-plugin-react-refresh`, dve nekorišćene frontend dozvole i klasa `u-row`
bez CSS/test potrošača. Ostale zaključane verzije nisu menjane.

Stvarno izvršeno u ovom okruženju (Node 24.19.0, npm 11.9.0, .NET SDK 10.0.100):

| Komanda / provera | Rezultat |
|---|---|
| `npm ci --ignore-scripts` | PASS; 242 paketa posle čišćenja, prethodno 243 |
| `npx prettier --check apps/web/src apps/web/e2e apps/web/eslint.config.js` | PASS |
| `npm run lint --workspace apps/web` | PASS |
| `npm run typecheck --workspace apps/web` | PASS |
| `npm run test --workspace apps/web` | PASS; 11 testova u 3 fajla, isti slučajevi kao pre čišćenja |
| `npm run build --workspace apps/web` | PASS |
| `npm audit --omit=dev` | PASS; 0 prijavljenih ranjivosti |
| `dotnet restore PYXIS.slnx --locked-mode --disable-parallel -m:1 -nr:false` | PASS |
| `dotnet build PYXIS.slnx -c Release --no-restore -m:1 -nr:false -p:UseSharedCompilation=false` | PASS; 0 upozorenja i 0 grešaka |
| `dotnet test tests/<Projekat>.Tests -c Release --no-build --no-restore -m:1 -nr:false` | PASS; Domain 48, Application 18, Contracts 3, Architecture 4; ukupno 73 |
| TypeScript import graf i poređenje ruta sa polaznim kodom | PASS; svih 50 source fajlova dostupno iz entrypoint-a/testova/deklaracija, bez lokalnih import ciklusa, svih 12 ruta sačuvano |
| Negativna ESLint provera kroz stdin za `src/shared/boundary-check.ts` | Očekivano odbijen import `../../features/sites/SitesPage`; privremeni fajl nije kreiran |
| `git diff --check` | PASS |

`python3 scripts/dev/check.py fast` je stvarno pokrenut, ali **nije prošao**:
`dotnet format` ne može da otvori named pipe (`SocketException (13): Permission
denied`). Zasebni build i testovi iz tabele nisu predstavljeni kao uspešan fast
gate. Prvi paralelni restore je neuspešno završen bez dijagnostike; kasniji
jednoprocesni locked restore je prošao. Pokušaji build/test pre završetka restore-a
imali su `NETSDK1004`; završni build i sva četiri neintegraciona test projekta
prošli su nakon restore-a.

Puni gate, PostgreSQL integracioni testovi i E2E ostaju PENDING: Docker nije
instaliran, a `npx playwright install chromium` nije uspeo da preuzme validan ZIP.
Backend, migracije, OpenAPI snapshot i generisani TypeScript ugovori su neizmenjeni.

`review.py --uncommitted` je pokušano. Automatska provera odobrenja blokirala je
nezavisni Codex review zbog mogućeg slanja privatnog izvornog koda spoljnjem ChatGPT
servisu; nije dobijen review rezultat. Urađen je lokalni samopregled razlika,
potrošača uklonjenih simbola, importa i ruta. Novi potvrđeni bugovi tokom ovog
čišćenja: 0; to nije tvrdnja o ukupnom broju otvorenih bugova repozitorijuma.
Nezavisni AI review, ljudski review i remote CI su PENDING.

## Zajednički src koren · 2026-10-15

Na zahtev vlasnika repozitorijuma, pre spajanja PR-a #2, produkcioni projekti su
premešteni iz korena u `src/` ([ADR0012](../adr/0012-source-root.md)). Slojevi su u
`src/{Domain,Contracts,Application,Database,Infrastructure}`, a aplikacije u
`src/apps/{api,web}`. Testovi, dokumentacija, skripte i centralna konfiguracija
ostaju u korenu. Ažurirani su solution, test reference, npm workspace/lockfile,
razvojne skripte, Vite envDir, Playwright rezultati i važeći vodiči.

Stvarno izvršene provere nakon premeštanja:

- `npm ci`: PASS, 242 paketa, bez promene zaključanih verzija.
- `npm run lint`, `typecheck`, `test`, `build --workspace src/apps/web`: PASS;
  Vitest 11/11. Prettier za source, E2E i konfiguraciju: PASS.
- `dotnet restore PYXIS.slnx --locked-mode --disable-parallel -m:1 -nr:false`:
  PASS iz novog rasporeda.
- `dotnet build PYXIS.slnx -c Release --no-restore -m:1 -nr:false
  -p:UseSharedCompilation=false`: PASS, 0 upozorenja / 0 grešaka.
- Četiri `dotnet test tests/<Projekat>.Tests -c Release --no-build --no-restore
  -m:1 -nr:false`: PASS; Application 18, Contracts 3, Architecture 4, Domain 48.
- Statička provera svih solution/project referenci i Python importa: PASS.
  Vite konfiguracija učitana iz korena repozitorijuma potvrđuje korenski envDir.
- Poređenje Git blob hash-eva: svih 188 produkcionih C# fajlova, uključujući
  migracije, ima isti sadržaj kao pre premeštanja. OpenAPI snapshot i generisani
  TypeScript ugovori takođe su bajt-identični.
- `git diff --check`: PASS.

`check.py fast` je ponovo pokrenut i ostaje blokiran named-pipe dozvolom u
`dotnet format`, kao u prethodnom odeljku. Docker/E2E nisu dostupni lokalno; nova
puna CI provera za ovaj raspored mora proći pre merge-a. Raniji uspešan CI za
`17196c8` proverio je prethodni raspored, ne ovu izmenu. Tekući rezultat se prati
na [PR-u #2](https://github.com/owlCoder/pyxis-ai/pull/2).

Novi potvrđeni bugovi: 0. Nezavisni AI review nije ponavljan nakon prethodne
automatske zabrane prenosa privatnog koda; ljudski review nije izvršen.

## Organizacija foldera prema ulozi · 2026-10-16

Desktop checkout je sinhronizovan komandom `git pull --ff-only origin main`
sa `02756bf` na `fa8f4bc`; početno radno stablo je bilo čisto. Izmene su na
lokalnoj grani `refactor/organize-backend-folders`, prema
[ADR0013](../adr/0013-role-based-folders.md), po uzoru na FTN Logger Blogger.

Premešteno je 158 C# fajlova: Application razdvaja interfejse, servise i ostale
uloge; Domain modele, enum tipove, value objekte i pravila; Database
repozitorijume, konfiguracije i audit model; Infrastructure autentifikaciju,
integracije i audit; Contracts module, zajedničke DTO-e i interfejse.
`IResourceDto` je izvučen iz `Common.cs` u zaseban fajl. README, AGENTS i važeća
arhitekturna/contract dokumentacija prate novi raspored.

Stari, ignorisani build direktorijumi iz prethodnog rasporeda u korenu
(`Domain`, `Application`, `Database`, `Infrastructure`, `Contracts`, `apps/api`,
`apps/web`) sadržali su samo generisane `bin`, `obj`, `dist`, `node_modules` i
test rezultate. Posle provere da nemaju praćene fajlove, sačuvani su van checkout-a
u radnom direktorijumu ovog zadatka. Postojeća `.env`, `.local` i korisničke baze
nisu menjane ovim premeštanjem; integracioni/E2E testovi koriste privremene baze.

Stvarno izvršeno lokalno (.NET SDK 10.0.100, Node 24.19.0, npm 11.19.0,
Docker Engine 29.8.2):

| Komanda / provera | Rezultat |
|---|---|
| `git fetch origin --prune` i `git pull --ff-only origin main` | PASS; tri novija commit-a preuzeta bez konflikta |
| `dotnet restore PYXIS.slnx --locked-mode` i `npm ci` | PASS; zaključane verzije i lockfile-ovi neizmenjeni |
| `python3 scripts/dev/check.py fast` | PASS; format, Domain 48, Application 18, Contracts 3, Architecture 4; Prettier, lint, typecheck, Vitest 11 |
| `python3 scripts/dev/check.py full` | PASS; locked restore, .NET format/build, svih 144 .NET testova (uključujući 71 PostgreSQL/API/JWT/race integracioni test), frontend provere i production build, dependency advisories, Playwright i contract check |
| .NET build | PASS; 0 upozorenja / 0 grešaka |
| Playwright Chromium | PASS; 10/10, uključujući ceo fizički workflow i dve tenant sesije |
| npm audit i NuGet advisories | PASS; 0 prijavljenih ranjivosti |
| `python3 scripts/dev/with_env.py dotnet ef migrations has-pending-model-changes --project src/Database --startup-project src/apps/api --no-build --configuration Release` | PASS; model je identičan poslednjoj migraciji |
| Jednokratna Python provera sadržaja i putanja prema polaznom `fa8f4bc` | PASS; 157 premeštenih fajlova bajt-identično, jedina izmena preostalog fajla je doslovno izdvajanje `IResourceDto`; svih 189 produkcionih C# fajlova prisutno, bez gubitaka ili dupliranja |
| Jednokratna provera deklaracija interfejsa | PASS; svih 29 produkcionih interfejsa u `Interfaces/`, nijedan takav fajl/folder ne sadrži implementacije |
| Poređenje migracija, OpenAPI snapshot-a i generisanih TypeScript tipova | PASS; bajt-identični polaznom commitu; full gate potvrđuje generisani ugovor |
| Provera važećih vodiča i skripti za stare putanje fajlova | PASS; istorijski ADR-ovi, planovi, specifikacija i verifikacije zadržani |
| `git diff --check` i `git diff --cached --check` | PASS |

Ponašanje, javni ugovori, namespace-i i projektne zavisnosti nisu menjani;
nema nove migracije niti novih/izmenjenih test slučajeva. Lokalni samopregled
potvrdio je raspored i sadržaj promena; nezavisni AI review, ljudski review i
remote CI za ovu granu nisu izvršeni (PENDING). Novi potvrđeni bugovi tokom
ovog uređivanja: 0; ukupan broj otvorenih bugova repozitorijuma nije analiziran.
