# Sprint 03 · R1-03

Stvarni rad je izveden 2026-10-13 na feature/r1-foundation. D oznake su simulirane procesne grupe, bez menjanja Git vremena ili predstavljanja dev profila kao ljudi. Status: locally verified, timski review PENDING.

## Planning

Cilj je svih osam kartica ove celine, pet Core i tri Extension, sa vertikalnom implementacijom i testovima.

### D7 — simulirani sprint dan

- Planirane story kartice: R103-US01,US02,US05.
- Realno izmenjeni fajlovi: src/Pyxis.Domain/Racks, src/Pyxis.Database/Racks, src/Pyxis.Database/Persistence/UnitOfWork.cs.
- Implementirano ponašanje: U/time invariants, globalna admission brava i status recheck; bounded own rezervacije.
- Pokrenute komande/testovi i rezultati: `check.py full`, istorijski R1-01–03 PASS (84 .NET /7 React /4 E2E); aktuelni R1-04 gate je u verification.md; pojedinačno mapiranje u `docs/testing/test-matrix.md`. Puna provera potvrđuje konačno integrisano stanje, ne izmišljeni raniji datum.
- Otkriveni bugovi i reprodukcija: evidencija u `docs/testing/verification.md`; domain invalid update failing regression i frontend select/notification problemi su ispravljeni.
- PR / stvarni reviewer / rezultat: feature/r1-foundation; AI review se izvršava zasebno; ljudski reviewer PENDING.
- Integracije/ugovori/ADR: R1-03 javni ugovor i ADR0001–0007; acceptance timova PENDING.
- Otvoreni rizici i dug: production identity/entitlement adapters, DB throughput i hierarchy paging iz known-limitations; ne označavati timski Done.

### D8 — simulirani sprint dan

- Planirane story kartice: R103-US03,US04.
- Realno izmenjeni fajlovi: src/Pyxis.Application/Racks/RacksService.cs, src/Pyxis.Infrastructure/ExternalAssets, tests/Pyxis.Integration.Tests/AcceptanceTests.cs.
- Implementirano ponašanje: Install/move, one asset one placement, weight rules, failed move rollback i tenant izolacija.
- Pokrenute komande/testovi i rezultati: `check.py full`, istorijski R1-01–03 PASS (84 .NET /7 React /4 E2E); aktuelni R1-04 gate je u verification.md; pojedinačno mapiranje u `docs/testing/test-matrix.md`. Puna provera potvrđuje konačno integrisano stanje, ne izmišljeni raniji datum.
- Otkriveni bugovi i reprodukcija: evidencija u `docs/testing/verification.md`; domain invalid update failing regression i frontend select/notification problemi su ispravljeni.
- PR / stvarni reviewer / rezultat: feature/r1-foundation; AI review se izvršava zasebno; ljudski reviewer PENDING.
- Integracije/ugovori/ADR: R1-03 javni ugovor i ADR0001–0007; acceptance timova PENDING.
- Otvoreni rizici i dug: production identity/entitlement adapters, DB throughput i hierarchy paging iz known-limitations; ne označavati timski Done.

### D9 — simulirani sprint dan

- Planirane story kartice: R103-US06..US08.
- Realno izmenjeni fajlovi: apps/web/src/features/racks, apps/web/e2e/workflows.spec.ts, scripts/dev/e2e.py, docs/testing.
- Implementirano ponašanje: Accessible U grid, future preview, heuristic, prazna migracija/demo i puna regresija tri modula.
- Pokrenute komande/testovi i rezultati: `check.py full`, istorijski R1-01–03 PASS (84 .NET /7 React /4 E2E); aktuelni R1-04 gate je u verification.md; pojedinačno mapiranje u `docs/testing/test-matrix.md`. Puna provera potvrđuje konačno integrisano stanje, ne izmišljeni raniji datum.
- Otkriveni bugovi i reprodukcija: evidencija u `docs/testing/verification.md`; domain invalid update failing regression i frontend select/notification problemi su ispravljeni.
- PR / stvarni reviewer / rezultat: feature/r1-foundation; AI review se izvršava zasebno; ljudski reviewer PENDING.
- Integracije/ugovori/ADR: R1-03 javni ugovor i ADR0001–0007; acceptance timova PENDING.
- Otvoreni rizici i dug: production identity/entitlement adapters, DB throughput i hierarchy paging iz known-limitations; ne označavati timski Done.

## Review

Lokalne API/React funkcije i automatizovani dokazi postoje; izvršiv demo je u docs/demos. Ljudsko odobrenje i consumer review nisu simulirani.

## Retro

Korisno: tri modula dele eksplicitne portove i jednu proverljivu admission sekciju; regresije su uhvaćene stvarnim testovima. Poboljšanje: sledeće isporuke deliti na manje fokusirane PR-ove i uključiti vlasnike consumer ugovora pre merge-a. Dnevni label nije realna procena trajanja za tim od više članova.
