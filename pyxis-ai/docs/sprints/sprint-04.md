# Sprint 04 · R1-04 i pregled UI-ja

User scope dodat 2026-10-13; četvrti timebox je nastavna simulacija. Stvarni rad/testovi izvedeni istog dana, bez lažnih datuma ili timskih reviewera. Planirani D10–D12 ne predstavljaju protekla tri dana.

## Planning

Šest Core kartica R104-US01…06 i tri Extension R104-US07…09; vertikalni backend/DB/API/UI, migracija postojećih podataka i regresija R1-01–03.

### D10 — simulirani sprint dan

- Kartice: US01/02. Izmenjeni Domain/Assets, Application/Assets, Database/Assets, AssetsLifecycle migration i AssetsV1.cs.
- Ponašanje: prijem, serial uniqueness, realni katalog i atomska instalacija/commission; prethodni placement backfill pre FK.
- Testovi: ReceiveNormalizesSerialAndRejectsDuplicatesAtomically, ConcurrentReceiptWithOneSerialHasOneWinner, OldRackEndpointsAlsoUpdateTheRealAssetLifecycle, UpgradePreservesExistingRackSnapshotBeforeAddingAssetForeignKey — PASS u finalnom full run-u.
- Ispravke: filter prazan string tretira se kao odsutan; pogrešan enum/numeric precision odbija se pre mutacije.
- Review: stvarni final AI review zasebno; human PENDING. Ugovori R1-04 i ADR0008.

### D11 — simulirani sprint dan

- Kartice: US03/04/05. Lifecycle, physical-location port, status/move/retire/decommission API i UI.
- Ponašanje: dozvoljene tranzicije, izvor netaknut posle failed move, release i istorija u zajedničkom commit-u; terminalna dekomisija.
- Testovi: InstallCommissionMoveWithdrawAndDecommissionKeepHistoryAndCapacityConsistent, CommissioningAndMoveRejectInactiveParentsWithoutChangingHistory, RetireRacingInstallHasOneConsistentLifecycleAndPhysicalLocation — PASS.
- Ispravke: Maintenance bez lokacije ne dobija install suggestions; metadata ne menja instalirane dimenzije ili ownership.
- Review/human acceptance PENDING do stvarnog rezultata; globalna brava i bounded picker su dokumentovan dug.

### D12 — simulirani sprint dan

- Kartice: US06/07/08/09. Istorija, CSV parser/preview/atomic import, components, RMA i novi infrastrukturni UI.
- Testovi: puni gate `python3 scripts/dev/check.py full` — 113 .NET, 11 React, 8 Chromium PASS (2026-10-13T14:32:51Z). Konkretnu mapu daju test-matrix i verification.
- Izmenjeni assets.spec.ts, csv.test.ts, AssetAcceptanceTests.cs, docs/design/ui-reference.md i demo s4.
- Ispravke: stabilan duplicate-slot kod, bounded RMA history, prejake UI forme sklopljene; local port restart TIME_WAIT provera popravljena.
- Review/PR stanje vodi verification; test nalozi nisu revieweri.

## Review i retro

Izvršiv demo pokriva sve lifecycle korake, komponentu i RMA i CSV. Regresija prvih 24 kartice ostaje zelena. Stanje kartica je CODE REVIEW do stvarnog ljudskog acceptance-a. Sledeći korak za tim je pregled javnih portova i mali fokusirani PR-ovi; produkcioni IAM/login i throughput optimizacije ostaju van ovog scope-a.

Završna korekcija 2026-10-13: stvarni review četiri P2, failing-before API/UI dokazi, pa ispravke i 116 .NET +11 React +10 E2E PASS kroz navedene komande. Finalni pre-push full/review je zaseban gate, a human approval ostaje PENDING.

Dodatni finalni review: physical-location read granica zatvorena uz jedan failed-before/passed-after integration test nad četiri GET pod-rute. Originalnih 116+11+10 iz ranijeg run-a su istorijski dokaz; aktuelni full rezultat je u latest-full.json.
