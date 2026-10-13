# ADR 0008 · atomski lifecycle i fizički placement

Status: implemented, 2026-10-13; human architecture approval PENDING. Supersedes aktuelne out-of-scope/production-unavailable pretpostavke ADR0004 nakon eksplicitnog proširenja korisnika. ADR0004 ostaje istorija prvog scope-a.

## Odluka

Assets poseduje autoritativni inventar, komponente, RMA i istoriju; Racks zadržava fizički placement/rezervacije. Koriste portove u Application sloju, jedan EF UOW i postojeću globalnu DB transaction bravu. Rack install/move/fulfil lifecycle callback izvršava se pre zajedničkog commit-a. Retire/RMA ship oslobađaju placement kroz Racks-owned port unutar iste transakcije.

Pre novog FK migracija backfill-uje već postojeće fizičke snapshot-e. Kod LEGACY i tip Other iskreno čuvaju nepoznatu klasifikaciju. OwnerTenant i stare dimenzije se ne menjaju. ReceivedAtUtc za legacy red preuzima poznati InstalledAtUtc kao fallback, bez tvrdnje o originalnom datumu prijema. Nova istorija počinje stvarnim sledećim događajem. Nema hard-delete asset-a.

## Posledice

Production koristi stvarni DB asset katalog; nedostajući IAM/entitlement adapteri ostaju fail-closed. Jedan asset ima jednu lokaciju; globalna brava ograničava throughput. CSV je batch do 100 sa potpunim rollback-om. RMA povrat ne pretpostavlja da je prethodni U još slobodan. Upgrade/race/rollback dokazi su u AssetAcceptanceTests.
