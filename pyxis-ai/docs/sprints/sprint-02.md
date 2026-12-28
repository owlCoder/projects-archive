# Sprint 02 · R1-02

Stvarni rad je izveden 2026-10-13 na feature/r1-foundation. D oznake su simulirane procesne grupe, bez menjanja Git vremena ili predstavljanja dev profila kao ljudi. Status: locally verified, timski review PENDING.

## Planning

Cilj je svih osam kartica ove celine, pet Core i tri Extension, sa vertikalnom implementacijom i testovima.

### D4 — simulirani sprint dan

- Planirane story kartice: R102-US01,US03.
- Realno izmenjeni fajlovi: src/Pyxis.Domain/Spaces, src/Pyxis.Database/Spaces, src/Pyxis.Application/Spaces.
- Implementirano ponašanje: Room/Zone parent veze i status; inactive room/site odbijaju novi rack.
- Pokrenute komande/testovi i rezultati: `check.py full`, istorijski R1-01–03 PASS (84 .NET /7 React /4 E2E); aktuelni R1-04 gate je u verification.md; pojedinačno mapiranje u `docs/testing/test-matrix.md`. Puna provera potvrđuje konačno integrisano stanje, ne izmišljeni raniji datum.
- Otkriveni bugovi i reprodukcija: evidencija u `docs/testing/verification.md`; domain invalid update failing regression i frontend select/notification problemi su ispravljeni.
- PR / stvarni reviewer / rezultat: feature/r1-foundation; AI review se izvršava zasebno; ljudski reviewer PENDING.
- Integracije/ugovori/ADR: R1-02 javni ugovor i ADR0001–0007; acceptance timova PENDING.
- Otvoreni rizici i dug: production identity/entitlement adapters, DB throughput i hierarchy paging iz known-limitations; ne označavati timski Done.

### D5 — simulirani sprint dan

- Planirane story kartice: R102-US02,US04,US05.
- Realno izmenjeni fajlovi: src/Pyxis.Application/Spaces/SpacesService.cs, apps/web/src/features/spaces/pages.tsx.
- Implementirano ponašanje: Namena i authoritative compatibility, environment limits, inventory pagination i unavailable semantika.
- Pokrenute komande/testovi i rezultati: `check.py full`, istorijski R1-01–03 PASS (84 .NET /7 React /4 E2E); aktuelni R1-04 gate je u verification.md; pojedinačno mapiranje u `docs/testing/test-matrix.md`. Puna provera potvrđuje konačno integrisano stanje, ne izmišljeni raniji datum.
- Otkriveni bugovi i reprodukcija: evidencija u `docs/testing/verification.md`; domain invalid update failing regression i frontend select/notification problemi su ispravljeni.
- PR / stvarni reviewer / rezultat: feature/r1-foundation; AI review se izvršava zasebno; ljudski reviewer PENDING.
- Integracije/ugovori/ADR: R1-02 javni ugovor i ADR0001–0007; acceptance timova PENDING.
- Otvoreni rizici i dug: production identity/entitlement adapters, DB throughput i hierarchy paging iz known-limitations; ne označavati timski Done.

### D6 — simulirani sprint dan

- Planirane story kartice: R102-US06..US08.
- Realno izmenjeni fajlovi: apps/api/Endpoints/SpacesEndpoints.cs, src/Pyxis.Domain/Spaces/Models.cs, apps/web/e2e/workflows.spec.ts.
- Implementirano ponašanje: Aisle, Controlled/Critical prava, idempotentna atomska primena expansion plana.
- Pokrenute komande/testovi i rezultati: `check.py full`, istorijski R1-01–03 PASS (84 .NET /7 React /4 E2E); aktuelni R1-04 gate je u verification.md; pojedinačno mapiranje u `docs/testing/test-matrix.md`. Puna provera potvrđuje konačno integrisano stanje, ne izmišljeni raniji datum.
- Otkriveni bugovi i reprodukcija: evidencija u `docs/testing/verification.md`; domain invalid update failing regression i frontend select/notification problemi su ispravljeni.
- PR / stvarni reviewer / rezultat: feature/r1-foundation; AI review se izvršava zasebno; ljudski reviewer PENDING.
- Integracije/ugovori/ADR: R1-02 javni ugovor i ADR0001–0007; acceptance timova PENDING.
- Otvoreni rizici i dug: production identity/entitlement adapters, DB throughput i hierarchy paging iz known-limitations; ne označavati timski Done.

## Review

Lokalne API/React funkcije i automatizovani dokazi postoje; izvršiv demo je u docs/demos. Ljudsko odobrenje i consumer review nisu simulirani.

## Retro

Korisno: tri modula dele eksplicitne portove i jednu proverljivu admission sekciju; regresije su uhvaćene stvarnim testovima. Poboljšanje: sledeće isporuke deliti na manje fokusirane PR-ove i uključiti vlasnike consumer ugovora pre merge-a. Dnevni label nije realna procena trajanja za tim od više članova.
