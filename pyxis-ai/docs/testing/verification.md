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
