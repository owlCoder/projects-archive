# Sledljivost 33 kartice

Originalne 24 i dodatnih devet R1-04 kartica imaju izvršiv backend i React UI. Status je **IMPLEMENTED / LOCAL VERIFIED / HUMAN REVIEW PENDING**, bez tvrdnje o timskom Done. Izvorni dokument kartica ostaje neizmenjen plan; ova matrica je evidencija implementacije.

| Kartica | Tip | UI ruta | Primarni stvarni testovi |
|---|---|---|---|
| R101-US01 | Core | `/sites, /sites/:id` | R101SiteCodesAreNormalizedAndConcurrentDuplicatesHaveOneWinner; RejectedSiteUpdateDoesNotPartiallyMutateTheEntity |
| R101-US02 | Core | `/sites/:id` | R101StatusesAndHardDeleteKeepResourceHistory; SiteClosureWaitsForTheSameLockAsAdmissionAndIsRecheckedAfterWaiting |
| R101-US03 | Core | `/sites/:id, /buildings/:id` | HierarchyAndExtensionInputsRejectInvalidRefsWithoutMutating; E2E all three modules |
| R101-US04 | Core | `/sites/:id` | R101UnavailableCapacityReturnsNullInsteadOfZero; R103InstallFulfilMoveLayoutAndSiteCapacityWorkEndToEnd |
| R101-US05 | Core | `/sites/:id` | R101ResponsibleRefsValidateIdentityBeforeReplacingTheList; E2E all three modules |
| R101-US06 | Extension | `/regions, /sites` | R101RegionFiltersCriticalityAndPlanHistoryHaveServerPolicies; E2E all three modules |
| R101-US07 | Extension | `/sites/:id` | R101RegionFiltersCriticalityAndPlanHistoryHaveServerPolicies; HierarchyAndExtensionInputsRejectInvalidRefsWithoutMutating |
| R101-US08 | Extension | `/sites/:id` | R101RegionFiltersCriticalityAndPlanHistoryHaveServerPolicies; HierarchyAndExtensionInputsRejectInvalidRefsWithoutMutating |
| R102-US01 | Core | `/buildings/:id, /rooms/:id` | R102HierarchyUniqueCodesAndInactiveParentsAreEnforced; HierarchyAndExtensionInputsRejectInvalidRefsWithoutMutating |
| R102-US02 | Core | `/zones/:id` | R102EnvironmentPurposeAndUnavailableAssetPortFailWithoutMutating; RejectedRoomAndZoneUpdatesPreserveAllOriginalValues |
| R102-US03 | Core | `/rooms/:id` | R102HierarchyUniqueCodesAndInactiveParentsAreEnforced; E2E inactive parent |
| R102-US04 | Core | `/zones/:id` | InvalidHumidityIsRejected; PartialLimitsAreRejected; R102EnvironmentPurposeAndUnavailableAssetPortFailWithoutMutating |
| R102-US05 | Core | `/zones/:id` | InventoryPagingReturnsOnlyTheRequestedRacksAndTheirPlacements; UnavailableInventoryIsNotAClaimOfAnEmptyInventory; TenantCannotReadAdministrativeInventory |
| R102-US06 | Extension | `/zones/:id` | R102AislesAndControlledZonesRejectForgedRoleHeaders; InactiveZoneKeepsAisleVisibleButRejectsPlacement |
| R102-US07 | Extension | `/zones/:id` | R102AislesAndControlledZonesRejectForgedRoleHeaders; RestrictedZoneChecksPermissionAndRole |
| R102-US08 | Extension | `/buildings/:id` | R102ExpansionApplyIsAtomicIdempotentAndDraftDoesNotAddCapacity; E2E zone extensions |
| R103-US01 | Core | `/zones/:id, /racks/:id` | RackHeightIsBounded; R103FailedMoveAndWeightViolationLeaveTheSourceAndReservationUntouched; E2E rack registration |
| R103-US02 | Core | `/racks/:id, /my/rack-reservations` | R103ConcurrentUClaimsHaveExactlyOneWinnerAndRetryIsIdempotent; TenantBDoesNotGetListCancelFulfilOrMoveTenantAData |
| R103-US03 | Core | `/racks/:id` | R103InstallFulfilMoveLayoutAndSiteCapacityWorkEndToEnd; R103ConcurrentInstallOfOneAssetInTwoRacksHasOnePhysicalLocation; ExactWeightLimitPassesButUnknownOrExcessFails |
| R103-US04 | Core | `/racks/:id` | R103FailedMoveAndWeightViolationLeaveTheSourceAndReservationUntouched; R103InstallFulfilMoveLayoutAndSiteCapacityWorkEndToEnd |
| R103-US05 | Core | `/racks/:id, /sites/:id` | R103InstallFulfilMoveLayoutAndSiteCapacityWorkEndToEnd; R103HalfOpenFutureWindowsAndInstalledPositionsAreDistinct |
| R103-US06 | Extension | `/racks/:id` | R103InstallFulfilMoveLayoutAndSiteCapacityWorkEndToEnd; React U grid tests; E2E all three modules |
| R103-US07 | Extension | `/racks/:id` | R103HalfOpenFutureWindowsAndInstalledPositionsAreDistinct; TouchingTimeWindowsDoNotOverlap; E2E future reservations |
| R103-US08 | Extension | `/racks/:id` | WeightSuggestionsPreferLowestCentreAndAreDeterministic; R103SuggestionsExcludeFutureReservedPositionsAndUnknownMass; SuggestionsFailWhenExistingPlacementMassIsUnknown |

API v1 rute i pravila su u docs/contracts/R1-01.md, R1-02.md i R1-03.md. Zajednički negativni auth/tenant testovi primenjuju se na sve tri celine: anonymous/read-only writes, TenantCannotReadAdministrativeInventory sa pet putanja, tenant B get/list/cancel/fulfil/move A, spoofed Role/Tenant body, produkcioni JWT negativni testovi. Testovi DB/audit rollback-a i Testcontainers race-a zaista koriste PostgreSQL.

Komanda: `python3 scripts/dev/check.py full`. Rezultat 2026-10-13: Domain34 + Application13 + Contracts3 + Architecture4 + Integration62 =116 .NET; React11; Chromium E2E10, svi prolaze. Lint/typecheck/build/format prolaze, bez build warnings, npm audit/NuGet advisory bez prijavljenih ranjivosti. Izvodi su u verification.md; sirovi rezultati .local su ignorisani. Ovo su reprezentativni automatizovani scenariji i ne tvrdimo proizvoljnih 100% coverage ili potpuno ručno QA odobrenje.

## R1-04 · dodatnih šest Core i tri Extension

| Kartica | Tip | UI ruta | Stvarni dokazi |
|---|---|---|---|
| R104-US01 | Core | `/assets, /assets/:id` | ReceiveNormalizesSerialAndRejectsDuplicatesAtomically; ConcurrentReceiptWithOneSerialHasOneWinner; InventoryEditsCannotChangeInstalledDimensionsOrLoseSerialUniqueness |
| R104-US02 | Core | `/assets, /assets/:id` | InstallCommissionMoveWithdrawAndDecommissionKeepHistoryAndCapacityConsistent; OldRackEndpointsAlsoUpdateTheRealAssetLifecycle; CommissioningAndMoveRejectInactiveParentsWithoutChangingHistory |
| R104-US03 | Core | `/assets, /assets/:id` | AssetRulesTests; CommissioningAndMoveRejectInactiveParentsWithoutChangingHistory; R104RequiresServerPermissionsAndRejectsTenantOwnershipSpoofing |
| R104-US04 | Core | `/assets, /assets/:id` | InstallCommissionMoveWithdrawAndDecommissionKeepHistoryAndCapacityConsistent; CommissioningAndMoveRejectInactiveParentsWithoutChangingHistory; R103InstallFulfilMoveLayoutAndSiteCapacityWorkEndToEnd |
| R104-US05 | Core | `/assets, /assets/:id` | InstallCommissionMoveWithdrawAndDecommissionKeepHistoryAndCapacityConsistent; RetireRacingInstallHasOneConsistentLifecycleAndPhysicalLocation; AssetRulesTests |
| R104-US06 | Core | `/assets, /assets/:id` | InstallCommissionMoveWithdrawAndDecommissionKeepHistoryAndCapacityConsistent; RmaHistoryIsPagedAndRejectsUnboundedRequests; R104RequiresServerPermissionsAndRejectsTenantOwnershipSpoofing |
| R104-US07 | Extension | `/assets, /assets/:id` | BulkImportRollsBackEveryRowOnValidationOrUniqueFailure; csv.test.ts; E2E CSV import previews quoted rows and commits the complete batch |
| R104-US08 | Extension | `/assets, /assets/:id` | ComponentSlotsAreScopedAndOperationalChangesRequireMaintenance; E2E server components and RMA shipping and return use the real lifecycle |
| R104-US09 | Extension | `/assets, /assets/:id` | RmaShippingReleasesRackAndRepairReturnRequiresReinstallation; RmaHistoryIsPagedAndRejectsUnboundedRequests; E2E server components and RMA shipping and return use the real lifecycle |

Finalni izvršeni full run: 116 .NET +11 React +10 E2E PASS; detalji i review stanje u verification.md. Originalni scope dokumenti/24 kartice ostaju izvorni plan, a R1-04 dopuna je zaseban dokument.

Review regresije: RMA stale version, asset-only unplaced release, maximum RMA text history i E2E metadata multi-purpose/root tenant. Failing-before/passing-after izvodi su u verification.md.

Dodatna security regresija: ReviewAssetOnlyReaderCannotSeeKnownPhysicalLocations, četiri GET putanje i pozitivan unplaced/catalog slučaj; failed-before/passed-after. Novi full zbir je u latest-full.json i korisničkom Test-results izveštaju.
