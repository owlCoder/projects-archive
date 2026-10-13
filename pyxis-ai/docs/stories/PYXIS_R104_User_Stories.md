# R1-04 · dodatnih devet kartica

Obim koji je korisnik dodao 2026-10-13: šest Core use-case-ova i sva tri proširenja iz ERS specifikacije §R1-04. Originalne 24 kartice ostaju neizmenjene. Stanje: implemented / locally verified / human review PENDING.

## R104-US01 · Prijem i evidencija IT opreme

Core, Sprint 4, D10 (simulacija), 5 SP.

Acceptance: Primi Server/GpuServer/StorageDevice/NetworkDevice/Other; kanonizuj kod i opcioni serijski broj; duplikat koda ili postojećeg serijskog broja odbij bez delimičnog upisa; dva konkurentna prijema istog serijskog broja imaju jednog pobednika.

API: `GET/POST /assets; PUT /assets/{id}`.

Dokaz: `ReceiveNormalizesSerialAndRejectsDuplicatesAtomically; ConcurrentReceiptWithOneSerialHasOneWinner; InventoryEditsCannotChangeInstalledDimensionsOrLoseSerialUniqueness`.

## R104-US02 · Instalacija i puštanje opreme u rad

Core, Sprint 4, D10 (simulacija), 8 SP.

Acceptance: Instaliraj samo Received opremu na validan rack/U; evidentiraj Installed i fizički placement atomski; puštanje u rad zahteva postojeću lokaciju i aktivne roditelje; nema dvostrukog placement-a.

API: `POST /assets/{id}/install; PUT /assets/{id}/status`.

Dokaz: `InstallCommissionMoveWithdrawAndDecommissionKeepHistoryAndCapacityConsistent; OldRackEndpointsAlsoUpdateTheRealAssetLifecycle; CommissioningAndMoveRejectInactiveParentsWithoutChangingHistory`.

## R104-US03 · Dozvoljene promene operativnog statusa

Core, Sprint 4, D11 (simulacija), 5 SP.

Acceptance: Installed prelazi u Operational ili Maintenance; Operational i Maintenance imaju dozvoljene povratne tranzicije; nevalidan ili stale-version zahtev ne menja stanje, audit ili istoriju.

API: `PUT /assets/{id}/status`.

Dokaz: `AssetRulesTests; CommissioningAndMoveRejectInactiveParentsWithoutChangingHistory; R104RequiresServerPermissionsAndRejectsTenantOwnershipSpoofing`.

## R104-US04 · Atomsko premeštanje opreme

Core, Sprint 4, D11 (simulacija), 8 SP.

Acceptance: Validna ciljna lokacija menja jedan placement i upisuje istoriju; neaktivan roditelj, overlap, promenjena masa ili nekompatibilna namena ostavljaju izvor netaknut.

API: `POST /assets/{id}/move`.

Dokaz: `InstallCommissionMoveWithdrawAndDecommissionKeepHistoryAndCapacityConsistent; CommissioningAndMoveRejectInactiveParentsWithoutChangingHistory; R103InstallFulfilMoveLayoutAndSiteCapacityWorkEndToEnd`.

## R104-US05 · Povlačenje i trajna dekomisija

Core, Sprint 4, D11 (simulacija), 5 SP.

Acceptance: Povlačenje uz razlog oslobađa U atomski; dekomisija zahteva Retired stanje i razlog; Decommissioned je terminalno i ne može se alocirati; trka povlačenja i instalacije ostaje konzistentna.

API: `POST /assets/{id}/retire|decommission`.

Dokaz: `InstallCommissionMoveWithdrawAndDecommissionKeepHistoryAndCapacityConsistent; RetireRacingInstallHasOneConsistentLifecycleAndPhysicalLocation; AssetRulesTests`.

## R104-US06 · Sledljiva istorija promena opreme

Core, Sprint 4, D12 (simulacija), 3 SP.

Acceptance: Svaka uspešna promena beleži actor/UTC/correlation/before/after/detail; neuspešna promena ne ostavlja istorijski događaj; GET istorije proverava server permissions i bounded paging.

API: `GET /assets/{id}/history`.

Dokaz: `InstallCommissionMoveWithdrawAndDecommissionKeepHistoryAndCapacityConsistent; RmaHistoryIsPagedAndRejectsUnboundedRequests; R104RequiresServerPermissionsAndRejectsTenantOwnershipSpoofing`.

## R104-US07 · Atomski bulk import iz CSV-a

Extension, Sprint 4, D12 (simulacija), 5 SP.

Acceptance: UI parsira CSV sa navodnicima, escaped quotes, CRLF/BOM i prikazuje pregled; 1–100 uređaja se upisuje u jednoj transakciji; greška ili duplikat bilo kog reda poništava ceo import.

API: `POST /assets/import`.

Dokaz: `BulkImportRollsBackEveryRowOnValidationOrUniqueFailure; csv.test.ts; E2E CSV import previews quoted rows and commits the complete batch`.

## R104-US08 · Komponentni inventar servera

Extension, Sprint 4, D12 (simulacija), 5 SP.

Acceptance: Server/GpuServer imaju jedinstvene slotove i opcione globalno jedinstvene serijske brojeve komponenti; izmena je dozvoljena u Received ili Maintenance; Operational server odbija upis bez mutacije.

API: `GET/POST /assets/{id}/components; DELETE /assets/{id}/components/{componentId}`.

Dokaz: `ComponentSlotsAreScopedAndOperationalChangesRequireMaintenance; E2E server components and RMA shipping and return use the real lifecycle`.

## R104-US09 · RMA slanje i povrat sa servisa

Extension, Sprint 4, D12 (simulacija), 5 SP.

Acceptance: Jedan aktivan RMA po uređaju; Open stavlja uređaj u Maintenance; Ship oslobađa placement i postavlja InRepair atomski; Resolve beleži rezultat i vraća Received, bez automatskog zauzimanja stare lokacije.

API: `GET/POST /assets/{id}/rmas; POST /rmas/{id}/ship|resolve`.

Dokaz: `RmaShippingReleasesRackAndRepairReturnRequiresReinstallation; RmaHistoryIsPagedAndRejectsUnboundedRequests; E2E server components and RMA shipping and return use the real lifecycle`.
