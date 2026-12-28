# PYXIS — User stories i sprint backlog (R1-01–R1-03)

**Datum:** 13.10.2026. | **Status:** planirani radni nalozi; nijedna kartica nije automatski označena kao implementirana.

## Šablon

- **Identifikator:** `R101-USnn` / `R102-USnn` / `R103-USnn`; mapira se na stabilnu oznaku celine iz specifikacije.
- **Tip:** Core = obavezni use-case/pravilo; Extension = korisnik je zatražio da se i originalno opciono proširenje implementira u istom sprintu.
- **User story:** „Kao [uloga], želim [mogućnost], kako bih [poslovna vrednost]“.
- **Acceptance:** Given/When/Then reprezentativni i negativni/rubni testovi; svaki scenario se povezuje sa tačnim test metodom i PR-om.
- **SP:** relativni story points za koordinaciju i simulaciju, NE tvrdnja o realnom trajanju; svakog sprinta je simulirano tri dana.
- **DoD:** backend + React UI + automatizovani dokazi + autorizacija/tenant + audit gde primenljivo + dokumentovani API/ADR + CI/review.

**Originalni namenski šablon user story-ja sa računarskih vežbi nije dostavljen.** Korišćen je standardni profesionalno-nastavni obrazac, bez tvrdnje da je ovo doslovno isti format.

## Indeks sprintova

| Sprint | Dani | Celina | User stories | Obavezna proširenja |
|---|---|---|---|---|
| Sprint 1 | D1–D3 | R1-01 | R101-US01–US08 | US06, US07, US08 |
| Sprint 2 | D4–D6 | R1-02 | R102-US01–US08 | US06, US07, US08 |
| Sprint 3 | D7–D9 | R1-03 | R103-US01–US08 | US06, US07, US08 |

## Sprint 1 — R1-01 Lokacije i objekti

### R101-US01 — Kreiranje i izmena lokacije

**Tip:** Core · **Simulirani dan:** D1–D2 · **SP:** 5 · **Specifikacija:** R1-01 · **Status:** BACKLOG.

**User story:** Kao **Data Center Administrator**, želim da kreiram i menjam lokaciju sa jedinstvenim kodom i adresom, kako bih vodim tačan katalog data centara.

**API/ugovor:** `POST /sites; PUT /sites/{siteId}`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: validan zahtev sa SiteCode NS-01, nazivom i Address. **Kada**: kreiram site. **Onda**: nastaje Draft site sa UUID identitetom i normalizovanim poslovnim kodom.
2. **Dato**: postoji NS-01. **Kada**: pošaljem code „ ns-01 “. **Onda**: dobijam 409 SITE_CODE_EXISTS i nema drugog zapisa.
3. **Dato**: korisnik bez infrastructure:manage ili tenant bez scope-a. **Kada**: pokuša da čita ili menja site. **Onda**: API odbija pre pristupa zaštićenim podacima.

**Implementacioni zadaci:** Domain Site+Address; unique DB index; create/update servis i endpoint; React list, forma, detail; NUnit/DB/API/security test.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R101-US02 — Status lokacije i zabrana novih aktivnosti

**Tip:** Core · **Simulirani dan:** D2 · **SP:** 5 · **Specifikacija:** R1-01 · **Status:** BACKLOG.

**User story:** Kao **Operations Manager**, želim da aktiviram, privremeno zatvaram i deaktiviram site, kako bih sprečim novo smeštanje resursa na nedostupnoj lokaciji.

**API/ugovor:** `POST /sites/{id}/activate|close|deactivate`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: Draft site i ovlašćen operater. **Kada**: aktivira site. **Onda**: status je Active, vreme i actor su auditovani.
2. **Dato**: TemporarilyClosed ili Deactivated site. **Kada**: R1-03 pokuša install ili reserve kroz SitePolicy. **Onda**: operacija je odbijena SITE_CLOSED bez izmene U.
3. **Dato**: site ima aktivne resurse. **Kada**: tražim fizičko brisanje. **Onda**: brisanje je zabranjeno; deaktivacija ostavlja istoriju i asset reference.

**Implementacioni zadaci:** State transition policy; SiteOperationalPolicy port; audit; status actions i potvrda u UI; concurrency test.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R101-US03 — Objekti i zgrade unutar lokacije

**Tip:** Core · **Simulirani dan:** D1–D2 · **SP:** 5 · **Specifikacija:** R1-01 · **Status:** BACKLOG.

**User story:** Kao **Data Center Administrator**, želim da vodim facility i building pod konkretnim site-om, kako bih imam jednoznačnu fizičku hijerarhiju.

**API/ugovor:** `POST /sites/{id}/facilities; POST /facilities/{id}/buildings`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: postoji validan Site i Facility. **Kada**: dodam Building. **Onda**: Building pripada tačno tom Facility, a posredno jednom Site-u.
2. **Dato**: nepostojeći parent ili duplikat koda unutar parent-a. **Kada**: probam da upišem Building. **Onda**: dobijam 404 ili 409, bez orphan zapisa.
3. **Dato**: postoji Building na Site A. **Kada**: pokušam da ga povežem sa Site B bez migracije. **Onda**: reparent se odbija; nema nedozvoljenog premeštanja.

**Implementacioni zadaci:** Facility+Building entities/constraints; repository; nested API; tree UI; FK/unique tests.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R101-US04 — Zbirni pregled kapaciteta lokacije

**Tip:** Core · **Simulirani dan:** D2 · **SP:** 3 · **Specifikacija:** R1-01 · **Status:** BACKLOG.

**User story:** Kao **Capacity Manager**, želim da vidim zbirni kapacitet po lokaciji, kako bih procenim raspoloživost bez pogrešne interpretacije.

**API/ugovor:** `GET /sites/{id}/capacity`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: rack modul nije povezan u Sprintu 1. **Kada**: otvorim Capacity panel. **Onda**: U brojke su null i DataCompleteness=NotAvailable, ne prikazuju se kao 0.
2. **Dato**: rack modul je povezan u Sprintu 3. **Kada**: zatražim site capacity. **Onda**: dobijam zbir za pripadajuće rack-ove: ukupno, zauzeto, sada rezervisano, slobodno, AsOfUtc.
3. **Dato**: korisnik bez infrastructure:read. **Kada**: zatraži zbirni prikaz. **Onda**: API vraća 403/404 bez agregiranih podataka.

**Implementacioni zadaci:** ISiteCapacityReader port; NotAvailable DTO; integracija s R1-03; cards UI; contract tests.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R101-US05 — Odgovorne operativne osobe

**Tip:** Core · **Simulirani dan:** D2 · **SP:** 3 · **Specifikacija:** R1-01 · **Status:** BACKLOG.

**User story:** Kao **Operations Manager**, želim da dodelim ili uklonim odgovorne osobe i odgovornosti lokaciji, kako bih znam kome pripada operativna eskalacija.

**API/ugovor:** `GET/PUT /sites/{id}/responsibles`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: validan IdentityRef sa odgovarajućom dodelom. **Kada**: dodam odgovornu osobu. **Onda**: čuva se referenca, funkcija i audit bez kreiranja korisnika.
2. **Dato**: nepostojeći ili neaktivan IdentityRef. **Kada**: probam dodelu. **Onda**: operacija se odbija bez lokalnog duplikata korisnika.
3. **Dato**: Tenant B ili neovlašćen korisnik. **Kada**: pokuša da promeni listu osoba. **Onda**: API vraća 403/404, a podaci nisu izloženi.

**Implementacioni zadaci:** IdentityLookup port; assignee commands; UI person ref picker; audit/negative tests.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R101-US06 — Više geografskih regiona

**Tip:** Extension · **Simulirani dan:** D3 · **SP:** 3 · **Specifikacija:** R1-01 · **Status:** BACKLOG.

**User story:** Kao **Data Center Administrator**, želim da upravljam regionima i pridružujem više site-ova svakom regionu, kako bih pregledam raspored infrastrukture po geografiji.

**API/ugovor:** `GET/POST /regions; filter /sites?regionCode=`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: dva regiona EU-SOUTH i EU-WEST. **Kada**: kreiram site-ove u oba. **Onda**: site ima tačno jedan region a filter vraća pripadajuće site-ove.
2. **Dato**: region code postoji bez obzira na velika/mala slova. **Kada**: kreiram isti ponovo. **Onda**: 409 REGION_CODE_EXISTS.
3. **Dato**: region ima aktivne site-ove. **Kada**: pokušam ga obrisati. **Onda**: brisanje se odbija da se ne naruši referencijalni integritet.

**Implementacioni zadaci:** Region catalog; FK/index; site region field; UI filter; tests.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R101-US07 — Klasifikacija kritičnosti lokacije

**Tip:** Extension · **Simulirani dan:** D3 · **SP:** 2 · **Specifikacija:** R1-01 · **Status:** BACKLOG.

**User story:** Kao **Operations Manager**, želim da odredim kritičnost site-a, kako bih razdvojim prioritet infrastrukture.

**API/ugovor:** `PUT /sites/{id}/criticality`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: postoji site i validan nivo Standard/Critical/Low. **Kada**: postavim Critical. **Onda**: status se vidi na detalju/lisiti i upis se audituje.
2. **Dato**: pošaljem nepoznat nivo. **Kada**: tražim izmenu. **Onda**: 422 CRITICALITY_INVALID, originalna vrednost ostaje.
3. **Dato**: read-only korisnik. **Kada**: pokuša da promeni kritičnost. **Onda**: API odbija zahtev.

**Implementacioni zadaci:** Criticality value/enum; validated update; UI badge; audit test.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R101-US08 — Plan kontinuiteta po lokaciji

**Tip:** Extension · **Simulirani dan:** D3 · **SP:** 5 · **Specifikacija:** R1-01 · **Status:** BACKLOG.

**User story:** Kao **Operations Manager**, želim da unosim i verzionišem osnovni plan kontinuiteta za site, kako bih postupak oporavka bude sledljiv.

**API/ugovor:** `GET/POST/PUT /sites/{id}/continuity-plans`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: validan plan sa koracima, kontaktima i ReviewedAtUtc. **Kada**: sačuvam novu verziju. **Onda**: starija verzija ostaje dostupna u istoriji sa actor-om.
2. **Dato**: plan nema neophodan opis ili ima nevalidno UTC vreme. **Kada**: pokušam objavu. **Onda**: dobijam validacionu grešku bez stvaranja aktivne verzije.
3. **Dato**: korisnik bez odgovarajućeg admin scope-a. **Kada**: pokuša da pročita osetljive kontakte plana. **Onda**: odgovor je 403/404, bez curenja kontakata.

**Implementacioni zadaci:** ContinuityPlan version/status; forms+history; audit/security tests; bez R3-12 engine-a.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

**Sprint gate:** sve Core + Extension kartice i integracioni demo rade; nije dozvoljeno prikazati sprint kao DONE sa nedovršenim proširenjima.

## Sprint 2 — R1-02 Prostorije i operativne zone

### R102-US01 — Kreiranje prostorija i operativnih zona

**Tip:** Core · **Simulirani dan:** D4 · **SP:** 5 · **Specifikacija:** R1-02 · **Status:** BACKLOG.

**User story:** Kao **Data Center Administrator**, želim da dodajem prostorije i zone pod Building, kako bih modelujem stvaran raspored prostora.

**API/ugovor:** `POST /buildings/{id}/rooms; POST /rooms/{id}/zones`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: validan Building u Active site-u. **Kada**: kreiram Room i dve Zone. **Onda**: svaka zone ima jedini parent Room i nasleđeni Site.
2. **Dato**: nepostojeći Room ili dupli ZoneCode u istom Room-u. **Kada**: pokušam kreiranje. **Onda**: 404/409 bez orphan-a.
3. **Dato**: zlonameran korisnik šalje tuđi SiteId kao drugi parent. **Kada**: pokuša cross-site attach. **Onda**: API odbija ili ignoriše nedozvoljeni input.

**Implementacioni zadaci:** Room/Zone model, FK+unique; site contract; API; hierarchical React pages.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R102-US02 — Namena zone i provera opreme

**Tip:** Core · **Simulirani dan:** D5 · **SP:** 5 · **Specifikacija:** R1-02 · **Status:** BACKLOG.

**User story:** Kao **Operations Manager**, želim da menjam namenu zone uz proveru postojećih AssetRef, kako bih ne ugrozim već instaliranu opremu.

**API/ugovor:** `PUT /zones/{id} (purpose)`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: zona nema opreme. **Kada**: promenim IT u Network. **Onda**: promena uspe i auditovana je.
2. **Dato**: zona ima IT-only AssetRef. **Kada**: promenim namenu u Utilities. **Onda**: dobijam ZONE_PURPOSE_INCOMPATIBLE i postojeća namena ostaje.
3. **Dato**: zona ima opremu a AssetCatalog adapter je nedostupan. **Kada**: pokušam promenu. **Onda**: 503 INVENTORY_UNAVAILABLE; namena se ne menja.

**Implementacioni zadaci:** purpose policy; IZoneInventoryReader/AssetCatalog; fail-closed; API/UI; integration tests.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R102-US03 — Promena statusa prostorije

**Tip:** Core · **Simulirani dan:** D4 · **SP:** 3 · **Specifikacija:** R1-02 · **Status:** BACKLOG.

**User story:** Kao **Operations Manager**, želim da aktiviram/deaktiviram prostoriju, kako bih onemogućim novo smeštanje rack-a u neaktivnu sobu.

**API/ugovor:** `POST /rooms/{id}/activate|deactivate`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: Room je Active. **Kada**: deaktiviram je. **Onda**: Room prelazi u Inactive i događaj ima audit.
2. **Dato**: Room je Inactive. **Kada**: pokušam da dodam novi rack preko ZonePlacementPolicy. **Onda**: dobijam ROOM_INACTIVE i nema novog rack-a.
3. **Dato**: Room je u Site TemporarilyClosed. **Kada**: pokušam je ponovo koristiti za rack. **Onda**: parent Site policy i dalje odbija placement.

**Implementacioni zadaci:** room state; policy port; UI status indicator; cross-module contract test.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R102-US04 — Ograničenja okruženja i pristupa

**Tip:** Core · **Simulirani dan:** D5 · **SP:** 5 · **Specifikacija:** R1-02 · **Status:** BACKLOG.

**User story:** Kao **Data Center Administrator**, želim da definišem temperaturu, vlagu, EnvironmentalClass i AccessClass, kako bih imam proverljive granice korišćenja zone.

**API/ugovor:** `PUT /zones/{id} (constraints)`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: opseg 18–26 °C i 35–60 %. **Kada**: sačuvam ga. **Onda**: ostaje upisan sa jedinicama i prikazan na UI-u.
2. **Dato**: opseg humidity 70–60 ili 101 %. **Kada**: pokušam upis. **Onda**: 422 ZONE_ENVIRONMENT_INVALID bez izmene.
3. **Dato**: AccessClass je Critical a requester nema scope. **Kada**: pokuša zaštićenu promenu. **Onda**: API odbija 403 i upisuje audit neuspeha gde je opravdano.

**Implementacioni zadaci:** immutable Limits value; validated app DTO; C/% labels; test classes+boundaries.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R102-US05 — Pregled rack-ova i opreme po zoni

**Tip:** Core · **Simulirani dan:** D5 · **SP:** 3 · **Specifikacija:** R1-02 · **Status:** BACKLOG.

**User story:** Kao **Technician**, želim da vidim rack-ove i postavljenu opremu izabrane zone, kako bih brže izvršavam operativni pregled.

**API/ugovor:** `GET /zones/{id}/inventory`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: postoji zone sa rack-ovima i AssetRef. **Kada**: otvorim inventory. **Onda**: prikazani su samo resursi zone, bez direktnog čitanja R1-04 tabela.
2. **Dato**: R1-03 adapter još nije povezan. **Kada**: otvorim inventory. **Onda**: status NotAvailable je različit od sigurno praznog skupa.
3. **Dato**: korisnik nema infrastructure:read. **Kada**: pogodi ZoneId preko URL-a. **Onda**: ne dobija listu ni detalje.

**Implementacioni zadaci:** read ports; pagination; unavailable UI; contract/authorization test.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R102-US06 — Hot/cold aisle oznake

**Tip:** Extension · **Simulirani dan:** D6 · **SP:** 2 · **Specifikacija:** R1-02 · **Status:** BACKLOG.

**User story:** Kao **Technician**, želim da označim hot i cold aisle pripadnost zone ili grupe rack-ova, kako bih vizuelno razlikujem tokove vazduha.

**API/ugovor:** `PUT /zones/{id}/aisle-labels`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: validan label Hot/Cold/None. **Kada**: sačuvam oznaku. **Onda**: UI i GET vraćaju istu oznaku.
2. **Dato**: nepoznata oznaka ili nepripadajući RackId. **Kada**: pošaljem zahtev. **Onda**: 422/404 bez mutacije.
3. **Dato**: zone status je Inactive. **Kada**: pogledam aisle podatke. **Onda**: oznaka ostaje vidljiva, ali ne odobrava novu instalaciju.

**Implementacioni zadaci:** AisleType; optional label per Zone/Rack; UI indicators; test.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R102-US07 — Kontrolisane zone pristupa

**Tip:** Extension · **Simulirani dan:** D6 · **SP:** 5 · **Specifikacija:** R1-02 · **Status:** BACKLOG.

**User story:** Kao **Security/Operations Manager**, želim da odredim app pristupna prava za Controlled zone, kako bih sprečim neovlašćeno administriranje oseljivog prostora.

**API/ugovor:** `PUT /zones/{id}/access-policy`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: AccessClass Controlled i policy traži zone:restricted:manage. **Kada**: operater sa pravom menja zonu. **Onda**: izmena uspe uz audit.
2. **Dato**: principal nema required claim. **Kada**: pokušam da menja kontrolisanu zonu. **Onda**: 403 bez promene i bez tuđih podataka.
3. **Dato**: client šalje lažni X-Tenant-Id ili Role. **Kada**: pokuša da zaobiđe policy. **Onda**: header/body ne menja server-side authorization.

**Implementacioni zadaci:** access policy DTO+persist; application auth check; UI locked states; security tests; bez brave/vrata.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R102-US08 — Planirana proširenja prostora

**Tip:** Extension · **Simulirani dan:** D6 · **SP:** 5 · **Specifikacija:** R1-02 · **Status:** BACKLOG.

**User story:** Kao **Capacity Manager**, želim da evidentiram plan budućih prostorija/zona i zasebno ga odobravam i primenjujem, kako bih razlikujem planirane i stvarne kapacitete.

**API/ugovor:** `POST /buildings/{id}/expansion-plans; POST /expansion-plans/{id}/approve|apply`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: validan predlog sa targetUtc i predviđenim prostorom. **Kada**: kreiram Draft. **Onda**: plan je prikazan, realni occupancy ostaje nepromenjen.
2. **Dato**: odobren plan ima unapred proverene parent code-ove. **Kada**: primenim ga prvi put. **Onda**: nastaju stvarni Room/Zone resursi uz atomarnu tranziciju Applied.
3. **Dato**: ponovim apply istog planId. **Kada**: API obradi retry. **Onda**: ne duplira prostorije; vrati idempotentni rezultat.

**Implementacioni zadaci:** SpaceExpansionPlan states; atomic apply; board UI; no phantom capacity tests.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

**Sprint gate:** sve Core + Extension kartice i integracioni demo rade; nije dozvoljeno prikazati sprint kao DONE sa nedovršenim proširenjima.

## Sprint 3 — R1-03 Rack-ovi i prostorni kapacitet

### R103-US01 — Registracija i status rack-a

**Tip:** Core · **Simulirani dan:** D7 · **SP:** 5 · **Specifikacija:** R1-03 · **Status:** BACKLOG.

**User story:** Kao **Data Center Administrator**, želim da registrujem rack sa U visinom i opcionalnom granicom mase, kako bih imam pouzdan prostorni inventar.

**API/ugovor:** `POST /zones/{id}/racks; POST /racks/{id}/activate|deactivate`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: aktivna Zone u Active Room i Site. **Kada**: kreiram Rack 42U / 800 kg. **Onda**: rack ima UUID, unique code u zoni, aktivan status i version.
2. **Dato**: room inactive, site closed ili rack height <=0. **Kada**: pokušam kreiranje. **Onda**: dobijam stabilan error bez zapisa.
3. **Dato**: rack je deactivated. **Kada**: pokušam rezervaciju ili instalaciju. **Onda**: RACK_INACTIVE čak i ako U slobodan.

**Implementacioni zadaci:** Rack entity+EF constraints; ancestor policy; UI list/create/status; tests.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R103-US02 — Rezervacija U pozicije

**Tip:** Core · **Simulirani dan:** D7 · **SP:** 8 · **Specifikacija:** R1-03 · **Status:** BACKLOG.

**User story:** Kao **Capacity Manager**, želim da rezervišem tačan U opseg uz owner i vremenski prozor, kako bih sprečim sudar buduće instalacije.

**API/ugovor:** `POST /racks/{id}/reservations; cancel`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: rack 42U slobodan i authenticated owner. **Kada**: rezervišem 11–14U u validnom periodu. **Onda**: nastaje Confirmed reservation sa StartU=11 HeightU=4.
2. **Dato**: opseg izlazi iz 42U ili već postoji overlapping reservation. **Kada**: pokušam rezervaciju. **Onda**: 422/409, bez preklopljenog claim-a.
3. **Dato**: dva request-a istovremeno rezervišu isti U. **Kada**: izvrše se konkurentno. **Onda**: najviše jedan završi uspešno; drugi dobija 409.

**Implementacioni zadaci:** U range+time interval; owner scope; DB transaction lock; API; UI form; concurrency test.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R103-US03 — Instalacija opreme u rack

**Tip:** Core · **Simulirani dan:** D8 · **SP:** 8 · **Specifikacija:** R1-03 · **Status:** BACKLOG.

**User story:** Kao **Technician**, želim da instaliram AssetRef na validnu poziciju, kako bih oprema zauzme bezbedan broj U i masu.

**API/ugovor:** `POST /racks/{id}/placements`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: AssetRef 4U/120kg, rack validan, U11–14 slobodno. **Kada**: instaliram AssetRef. **Onda**: jedan placement nastaje, occupancy raste za 4U, audit je upisan.
2. **Dato**: U se preklapa ili masa premašuje granicu. **Kada**: pokušam instalaciju. **Onda**: 409 RACK_POSITION_OCCUPIED/WEIGHT_LIMIT_EXCEEDED bez promena.
3. **Dato**: AssetId već stoji u drugom rack-u ili AssetCatalog ne radi. **Kada**: pokušam upis. **Onda**: ASSET_ALREADY_INSTALLED/503, nema duplih ili parcijalnih zapisa.

**Implementacioni zadaci:** AssetCatalogPort; install service, reservation fulfil, unique asset; UI action; tests+rollback.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R103-US04 — Atomsko premeštanje opreme između rack-ova

**Tip:** Core · **Simulirani dan:** D8 · **SP:** 8 · **Specifikacija:** R1-03 · **Status:** BACKLOG.

**User story:** Kao **Technician**, želim da premestim ugrađenu opremu iz izvornog u ciljni rack, kako bih promenim lokaciju bez gubitka stanja.

**API/ugovor:** `POST /rack-placements/{id}/move`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: validan source i slobodan kompatibilan target. **Kada**: izvršim move. **Onda**: source se oslobađa i target zauzima u jednoj transakciji.
2. **Dato**: target ima overlap, previše kg ili je inactive. **Kada**: pokušam move. **Onda**: dobijam 409 i source ostaje potpuno netaknut.
3. **Dato**: konkurentan move ka istom target-u. **Kada**: dva operatora pošalju zahteve. **Onda**: locking redosled sprečava nekonzistentno stanje i double placement.

**Implementacioni zadaci:** transaction move; deterministic lock; API/modal UI; integration and concurrency test.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R103-US05 — Pregled zauzetosti i prostornog kapaciteta

**Tip:** Core · **Simulirani dan:** D7–D8 · **SP:** 5 · **Specifikacija:** R1-03 · **Status:** BACKLOG.

**User story:** Kao **Capacity Manager**, želim da vidim total, occupied, reserved i available U po rack-u i agregirano, kako bih mogu da procenim stvarni slobodan prostor.

**API/ugovor:** `GET /racks/{id}/occupancy; GET /sites/{id}/capacity`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: rack 42U ima 4U installed i 4U reserved sada. **Kada**: zatražim occupancy. **Onda**: ukupno=42, occupied=4, reserved=4, available=34 bez double counting-a.
2. **Dato**: rezervacija je expired ili Future a atUtc=now. **Kada**: prikažem current occupancy. **Onda**: ne računam je kao trenutno zauzetu rezervaciju.
3. **Dato**: u site-u postoje rack-ovi u dve zone. **Kada**: zatražim zbir. **Onda**: R1-01 aggregator vraća tačno zbirne brojke uz AsOfUtc.

**Implementacioni zadaci:** read aggregations, ISO UTC query, SiteCapacityReader adapter; cards+table; boundary tests.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R103-US06 — Grafički prikaz U rasporeda

**Tip:** Extension · **Simulirani dan:** D9 · **SP:** 5 · **Specifikacija:** R1-03 · **Status:** BACKLOG.

**User story:** Kao **Technician**, želim da gledam vertikalnu mapu rack-a od U1 do najviše U, kako bih brzo uočim slobodne, zauzete i rezervisane pozicije.

**API/ugovor:** `GET /racks/{id}/layout`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: rack 42U sa placement 11–14. **Kada**: otvorim rack detail. **Onda**: vertikalni redovi prikazuju U1 dole; 11–14 su jedan dosledan placement.
2. **Dato**: postoje future i current reservations. **Kada**: promenim `atUtc`. **Onda**: UI jasno menja rezervisano stanje bez skrivanja installed asset-a.
3. **Dato**: korisnik koristi tastaturu ili screen reader. **Kada**: pregleda mapu. **Onda**: dostupna je tekstualna lista U intervala i status nije određen samo bojom.

**Implementacioni zadaci:** API layout projection; React accessible RackUGrid; RTL/E2E test.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R103-US07 — Rezervacija budućeg prostora

**Tip:** Extension · **Simulirani dan:** D9 · **SP:** 5 · **Specifikacija:** R1-03 · **Status:** BACKLOG.

**User story:** Kao **Capacity Manager**, želim da odaberem budući vremenski prozor za U poziciju, kako bih planiram buduću instalaciju bez sudara.

**API/ugovor:** `POST /racks/{id}/reservations sa FromUtc/UntilUtc`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: rezervacija [10:00,11:00) i druga [11:00,12:00). **Kada**: rezervišem isti U. **Onda**: oba intervala su dozvoljena zbog half-open semantike.
2. **Dato**: rezervacije istog U se preklapaju i prostorno i vremenski. **Kada**: potvrdim drugu. **Onda**: 409 RESERVATION_CONFLICT.
3. **Dato**: asset je već trajno installed na U. **Kada**: pokušam future reserve tog U. **Onda**: rezervacija se odbija uprkos budućem terminu.

**Implementacioni zadaci:** interval/UTC logic; time picker with timezone labels; cancel/expiry tests.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

### R103-US08 — Predlog rasporeda opreme prema težini

**Tip:** Extension · **Simulirani dan:** D9 · **SP:** 5 · **Specifikacija:** R1-03 · **Status:** BACKLOG.

**User story:** Kao **Capacity Manager**, želim da dobijem objašnjivo rangirane validne U pozicije za poznati AssetRef, kako bih postavim težu opremu povoljnije bez prekoračenja granica.

**API/ugovor:** `GET /racks/{id}/placement-suggestions?assetId=`.

**Kriterijumi prihvatanja (Given / When / Then):**

1. **Dato**: rack ima više validnih pozicija a AssetRef ima poznatu masu. **Kada**: tražim predlog. **Onda**: API vraća deterministički rangirane pozicije i scoring rationale, favorizuje niži centar mase.
2. **Dato**: kandidat preklapa rezervaciju, prelazi U/weight limit ili pripada blocked parent-u. **Kada**: algoritam izračunava kandidate. **Onda**: nevalidna pozicija se nikad ne pojavljuje u odgovoru.
3. **Dato**: asset nema poznatu masu ili rack nema moguće mesto. **Kada**: tražim predlog. **Onda**: API vraća razložan unavailable/no-placement ishod, bez tvrdnje o globalnom optimumu.

**Implementacioni zadaci:** pure function score/rank; no optimizer dependency; explanation UI; determinism tests.

**Testni dokaz:** automatizovati sva tri navedena scenarija na odgovarajućem nivou; proveriti i serversku autorizaciju, error code i negativni tenant scenario gde postoji privatni/tenant-owned podatak. Priložiti naziv testa i prolazan CI u PR-u.

**Sprint gate:** sve Core + Extension kartice i integracioni demo rade; nije dozvoljeno prikazati sprint kao DONE sa nedovršenim proširenjima.

## Mapiranje kartice na Tapiz i PR

Svaka kartica ide pod Epic sa ID-jem iz specifikacije. Predloženo imenovanje zadatka: `R103-US03: Instalacija opreme u rack`. Podzadaci su **Domain / Application / DB / API / React / Tests / Docs**, ali se story smatra završenim tek kad vertikalna celina radi. PR naziv `feat(R1-03/R103-US03): validate and install rack placement`; PR opis sadrži tri acceptance scenarija, izlaz testova, migracije, tenant impact, link na ADR/contract, screenshot UI-a i ime stvarnog reviewera. Kolona `simulated_day` nije istorijski timestamp.

## Cross-sprint regression

- R101-US02 je proverljiv u Sprintu 1 preko policy contract-a, a ponovo u Sprintu 3 nad stvarnom instalacijom/rezervacijom.
- R101-US04 pokazuje `NotAvailable` u Sprintu 1; potom stvarnu agregaciju u Sprintu 3.
- R102-US03 je proverljiv u Sprintu 2 preko policy contract-a, a potom nad stvarnim rack create endpoint-om u Sprintu 3.
- R102-US05 pokazuje `NotAvailable` kada inventory source nedostaje; potom listu stvarnih rack-ova i samo poznatih AssetRef u Sprintu 3.
- R103-US07 je nadogradnja istog modela kao R103-US02; ne uvoditi drugi tip rezervacije.
- R103-US08 je čista rang-funkcija iznad postojećih validacionih pravila; **nikada** ne zaobilazi poslovne invarijante.
