# Lokalni runbook

## Konfiguracija i procesi

`setup.py` generiše nasumičnu DB lozinku u `.env` (0600), bez prepisivanja postojećeg fajla. `.env.example` je šablon bez tajni. `run.py start` podiže Compose Postgres 18.4, pravi API Release build, primenjuje migracije i demo preko application use-case-ova, a zatim pokreće API 5031 i web 5173 kao zasebne lokalne procese. Logovi/PID evidencija su u `.local` i ne ulaze u Git.

```sh
python3 scripts/dev/run.py start
python3 scripts/dev/run.py status
python3 scripts/dev/run.py stop
```

DB volume `pyxis-ai_pyxis-data` ostaje sačuvan pri stop/start. Skripta proverava vlasništvo PID-a i odbija zauzete portove umesto gašenja nepoznatog servisa. Tapiz Boards na 3004/MySQL 3307 je zaseban servis.

## Migracije i seed

```sh
python3 scripts/dev/with_env.py dotnet run --project src/apps/api -c Release -- --migrate
python3 scripts/dev/with_env.py dotnet run --project src/apps/api -c Release -- --seed
python3 scripts/dev/with_env.py dotnet run --project src/apps/api -c Release -- --demo
```

`--seed` pravi osnovnu hijerarhiju sa stabilnim UUID-ovima. `--demo` dodaje continuity plan, odgovornu osobu, jedan placement i jednu buduću rezervaciju ako ne postoje. Rezervacija koristi prvi zabeleženi period od naredne UTC ponoći do +2h; ponovni seed ne pomera period i ne resetuje ručno uređene podatke. Demo može odbiti novu operaciju ako su parent-i ručno deaktivirani ili je njeno mesto već zauzeto; greška je eksplicitna. Oba seed režima su dozvoljena samo sa eksplicitnim Development auth.

Nova migracija: `dotnet tool restore`, pa `python3 scripts/dev/with_env.py dotnet ef migrations add Naziv --project src/Database --startup-project src/apps/api`. Pregledati SQL/FK i izvršiti praznu migraciju kroz `check.py full`. Baza se ne resetuje automatski.

## Kontrolisani failure režimi

U `.env` postavite `Integrations__CapacityEnabled=false`, `Integrations__InventoryEnabled=false` ili `DemoAssets__Available=false`, pa stop/start. Kapacitet vraća `NotAvailable` sa null brojkama; inventar može biti `NotAvailable` ili `Partial`; purpose promena sa nepoznatim inventarom odbija upis. Asset install/move vraća `503 ASSET_LOOKUP_UNAVAILABLE`. To nisu lažni prazni rezultati.

## Auth i greške

Development uključuje `X-Dev-Actor` samo kada su i okruženje Development i `Auth__EnableDevelopment=true`. Profil sadrži stabilni subject, tenant i permissions; HTTP Role/X-Tenant-Id ne daju prava. Production traži `Auth__Authority=https://...`, `Auth__Audience=...` i spoljašnju verifikaciju tokena. Nedostajući auth config zaustavlja startup. Trajni asset katalog je implementiran. Produkcioni identity i entitlement servisi nisu deo ovog scope-a: nepoznati adapteri odbijaju njihove zavisne operacije.

API v1 greške nose stabilni `errorCode` i `correlationId`; `409` znači konflikt/stale version i zahteva osvežavanje podataka. Potpisan token i authenticated principal su uslov za svaki poslovni endpoint. Health je jedini anonimni poslovni servis; OpenAPI je dostupan u development-u. Body limit je 1 MB; API v1 rate limit je 300/min po verifikovanom subject-u.

## Dokazi i otklanjanje problema

`check.py full` beleži komande i exit kodove u `.local/checks/latest.json`. NUnit TRX, Playwright JSON/screenshot i review log su lokalni. Ako API health ne uspe, proveriti `.local/api.log`, Docker Desktop i `docker compose ps`. Ako port nije slobodan, proveriti servis koji ga koristi; start ga neće zameniti. Ne pokretati `docker compose down -v` nad korisničkim podacima.

Native Codex hookovi zahtevaju pregled/trust tačnih definicija u `/hooks` prema zvaničnim pravilima. `SessionStart` učitava lokalni kontekst; `Stop` izvršava brze provere i vraća block na neuspeh ili timeout, sa zaštitom od rekurzije. Pregledati nalaze automatizovanog review-a pre merge-a; ljudsko timsko odobrenje ostaje zasebno.

Lokalni Codex CLI 0.149.0 je odbio desktop model gpt-6.1-sol. Review skripta zato koristi repo-scoped gpt-5.5, koji je pokrenuo stvarni review, bez izmene globalnog modela; opciono `PYXIS_REVIEW_MODEL` menja samo reviewer. Izvor model/review_model konfiguracije: https://learn.chatgpt.com/docs/config-file/config-reference.

R1-04 demo: docs/demos/s4.md. AssetsLifecycle migracija čuva prethodne placement-e; LEGACY/Other metadata može se klasifikovati kroz UI. `run.py` proverava zauzet port TCP povezivanjem, pa TIME_WAIT prethodnog procesa ne sprečava restart. Latest-full.json ostaje poslednji full dokaz i nakon fast checks.
