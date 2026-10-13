# Sprint 01 · R1-01

Stvarni rad je izveden 2026-10-13 na feature/r1-foundation. D oznake su simulirane procesne grupe, bez menjanja Git vremena ili predstavljanja dev profila kao ljudi. Status: locally verified, timski review PENDING.

## Planning

Cilj je svih osam kartica ove celine, pet Core i tri Extension, sa vertikalnom implementacijom i testovima.

### D1 — simulirani sprint dan

- Planirane story kartice: R101-US01..US03.
- Realno izmenjeni fajlovi: src/Pyxis.Domain/Sites, src/Pyxis.Database/Sites, Directory.Packages.props, apps/api/Program.cs.
- Implementirano ponašanje: Slojevi, canonical site/region codes, auth, migracija i parent FK; reference LoggerBlogger su strukturno pregledane.
- Pokrenute komande/testovi i rezultati: `check.py full`, istorijski R1-01–03 PASS (84 .NET /7 React /4 E2E); aktuelni R1-04 gate je u verification.md; pojedinačno mapiranje u `docs/testing/test-matrix.md`. Puna provera potvrđuje konačno integrisano stanje, ne izmišljeni raniji datum.
- Otkriveni bugovi i reprodukcija: evidencija u `docs/testing/verification.md`; domain invalid update failing regression i frontend select/notification problemi su ispravljeni.
- PR / stvarni reviewer / rezultat: feature/r1-foundation; AI review se izvršava zasebno; ljudski reviewer PENDING.
- Integracije/ugovori/ADR: R1-01 javni ugovor i ADR0001–0007; acceptance timova PENDING.
- Otvoreni rizici i dug: production identity/entitlement adapters, DB throughput i hierarchy paging iz known-limitations; ne označavati timski Done.

### D2 — simulirani sprint dan

- Planirane story kartice: R101-US01..US05.
- Realno izmenjeni fajlovi: src/Pyxis.Application/Sites/SitesService.cs, apps/api/Endpoints/SitesEndpoints.cs, apps/web/src/features/sites/pages.tsx.
- Implementirano ponašanje: Create/update/status, hijerarhija, identity reference, site capacity i audit rollback.
- Pokrenute komande/testovi i rezultati: `check.py full`, istorijski R1-01–03 PASS (84 .NET /7 React /4 E2E); aktuelni R1-04 gate je u verification.md; pojedinačno mapiranje u `docs/testing/test-matrix.md`. Puna provera potvrđuje konačno integrisano stanje, ne izmišljeni raniji datum.
- Otkriveni bugovi i reprodukcija: evidencija u `docs/testing/verification.md`; domain invalid update failing regression i frontend select/notification problemi su ispravljeni.
- PR / stvarni reviewer / rezultat: feature/r1-foundation; AI review se izvršava zasebno; ljudski reviewer PENDING.
- Integracije/ugovori/ADR: R1-01 javni ugovor i ADR0001–0007; acceptance timova PENDING.
- Otvoreni rizici i dug: production identity/entitlement adapters, DB throughput i hierarchy paging iz known-limitations; ne označavati timski Done.

### D3 — simulirani sprint dan

- Planirane story kartice: R101-US06..US08.
- Realno izmenjeni fajlovi: src/Pyxis.Domain/Sites/Models.cs, src/Pyxis.Contracts/V1.cs, tests/Pyxis.Integration.Tests/AcceptanceTests.cs.
- Implementirano ponašanje: Region filter, kritičnost i append-only continuity istorija; osetljivi kontakti zahtevaju manage.
- Pokrenute komande/testovi i rezultati: `check.py full`, istorijski R1-01–03 PASS (84 .NET /7 React /4 E2E); aktuelni R1-04 gate je u verification.md; pojedinačno mapiranje u `docs/testing/test-matrix.md`. Puna provera potvrđuje konačno integrisano stanje, ne izmišljeni raniji datum.
- Otkriveni bugovi i reprodukcija: evidencija u `docs/testing/verification.md`; domain invalid update failing regression i frontend select/notification problemi su ispravljeni.
- PR / stvarni reviewer / rezultat: feature/r1-foundation; AI review se izvršava zasebno; ljudski reviewer PENDING.
- Integracije/ugovori/ADR: R1-01 javni ugovor i ADR0001–0007; acceptance timova PENDING.
- Otvoreni rizici i dug: production identity/entitlement adapters, DB throughput i hierarchy paging iz known-limitations; ne označavati timski Done.

## Review

Lokalne API/React funkcije i automatizovani dokazi postoje; izvršiv demo je u docs/demos. Ljudsko odobrenje i consumer review nisu simulirani.

## Retro

Korisno: tri modula dele eksplicitne portove i jednu proverljivu admission sekciju; regresije su uhvaćene stvarnim testovima. Poboljšanje: sledeće isporuke deliti na manje fokusirane PR-ove i uključiti vlasnike consumer ugovora pre merge-a. Dnevni label nije realna procena trajanja za tim od više članova.
