# PYXIS AI · R1 infrastruktura

Izvršiv lokalni monorepo za FTN predmet **Elementi razvoja softvera**: R1-01 lokacije i objekti, R1-02 prostorije i zone, R1-03 rack kapacitet i R1-04 životni ciklus IT opreme. Implementirane su 33 kartice: originalne 24 i dodatnih devet za R1-04, ukupno 21 Core i 12 Extension. Status tehničke verifikacije i review-a je u [matrici](docs/testing/test-matrix.md); timska odobrenja se ne podrazumevaju.

## Lokalno pokretanje

Potrebni su .NET 10 SDK, Node 24.15+ (24.x), npm 11+, Python 3 i aktivan Docker Desktop. Paketi imaju tačne verzije i lockfile-ove.

```sh
npm ci
dotnet tool restore
python3 scripts/dev/setup.py
python3 scripts/dev/install_hooks.py
npx playwright install chromium
python3 scripts/dev/run.py start
```

Aplikacija: http://localhost:5173 · API health: http://localhost:5031/api/health · OpenAPI: http://localhost:5031/openapi/v1.json. PostgreSQL sluša samo na `127.0.0.1:5438`; API i Vite takođe koriste loopback. Lokalni procesi rade nezavisno od otvorenog terminala. `python3 scripts/dev/run.py status` prikazuje njihove PID-ove; `stop` zaustavlja samo PYXIS i čuva podatke u Docker volume-u.

Razvojni profil bira se na vrhu aplikacije: infra administrator, read-only operator, technician, Tenant A, Tenant B ili korisnik bez dozvola. To su razvojni identiteti za testiranje, bez registracije ili lozinki. Tapiz nalozi su odvojeni; lokalni podaci za njih ostaju u ignorisanom `.local/tapiz/`.

`start` primenjuje migracije i idempotentan demo: dve lokacije, fizičku hijerarhiju, tri rack-a, continuity plan, odgovornu osobu, instalirani Asset-S1 u drugom rack-u i buduću rezervaciju u prvom. Postojeći resursi se ne resetuju. [Runbook](docs/runbook.md) opisuje konfiguraciju i kvarove; [demo opreme](docs/demos/s4.md) daje korake za proveru.

## Provere i review

```sh
python3 scripts/dev/check.py fast
python3 scripts/dev/check.py full
python3 scripts/dev/review.py --uncommitted
```

`full` izvršava locked restore, format, .NET build/test, npm lint/typecheck/Vitest/build, dependency advisories, praznu migraciju, seed, PostgreSQL race/tenant testove i Playwright. DB i E2E koriste privremene baze; lokalni korisnički podaci se ne brišu. Izveštaji su u `.local/checks`, `.local/test-results`, `.local/e2e` i `.local/reviews`.

Git `pre-commit` pokreće brze provere; `pre-push` zabranjuje direktan push na `main`, pokreće pune provere i stvarni Codex CLI review. Review skripta blokira push na neuspešno izvršavanje ili P0/P1/P2 nalaze; njihovo razrešenje zahteva pregled i regresione testove. AI review nije ljudsko odobrenje. GitHub Actions pokreće isti skup provera.

Root [AGENTS.md](AGENTS.md) sadrži važeća pravila rada, arhitekture i provera za ovaj repozitorijum. Repo skills su u `.agents/skills/`. Native Codex `SessionStart`/`Stop` definicije su u `.codex/hooks.json`; moraju se odobriti u Codex `/hooks`, što je zahtev [zvaničnog hook mehanizma](https://learn.chatgpt.com/docs/hooks). Git hookovi se aktiviraju lokalno instalacionom komandom iznad; instalacija ne menja Codex trust evidenciju.

## Arhitektura i javna granica

`src/apps/api` (.NET API), `src/apps/web` (React/Vite/TypeScript), zasebni slojevi `Domain`, `Application`, `Database`, `Infrastructure`, `Contracts` u `src/` i pet test projekata u `tests/`. Jedna PostgreSQL baza sa modulskim shemama i atomskim auditom. Svi infrastrukturni write use-case-ovi koriste istu transakcionu DB bravu; status roditelja i zauzeće se proveravaju tek po njenom dobijanju.

Unutar slojeva folderi prate ulogu i modul, po uzoru na nastavni Logger Blogger: `Application/Interfaces/Repositories/Sites/` je odvojen od `Application/Services/Sites/`; Domain razdvaja `Models/`, `Enums/`, `ValueObjects/` i `Rules/`, a Database `Repositories/` i `Configurations/`. [Raspored i primeri](docs/adr/0013-role-based-folders.md) određuju gde se dodaje novi tip.

[Arhitektura](docs/architecture/module-map.md) · [ADR odluke](docs/adr/0001-modular-monolith.md) · [Ugovori](docs/contracts/README.md) · [Ograničenja](docs/known-limitations.md) · [Plan](docs/plans/PYXIS_R1_Implementacioni_Plan.md) · [24 kartice](docs/stories/PYXIS_R1_User_Stories.md) · [Specifikacija](docs/source/ERS_Projektna_Specifikacija.md).

Produkcioni backend zahteva validan HTTPS OIDC Authority/Audience i proverava JWT potpis, issuer, audience i rok. R1-04 koristi trajni inventar, CSV import, server komponente i RMA. Pun R1-08/09 IAM, produkcioni UI login, napajanje i hlađenje nisu implementirani; razvojni adapteri se ne uključuju u Production. UI predstavlja prostorni kapacitet i ne tvrdi da je kompletan data centar operativno spreman.

Dodatni [R1-04 plan](docs/plans/R1-04-Implementation.md) beleži korisnikovo proširenje originalnog scope-a; [devet novih kartica](docs/stories/PYXIS_R104_User_Stories.md) i [UI reference](docs/design/ui-reference.md) prate finalnu implementaciju.
