# R1-04 · životni ciklus opreme

Korisnik je 2026-10-13 izričito proširio zadatak na R1-04 Core + sva tri proširenja. Ta instrukcija ima prednost nad originalnom out-of-scope napomenom u AGENTS.md. Root AGENTS.md ostaje tačna kopija dostavljenog PYXIS_AGENTS.md. Merodavna proširenja iz ERS §R1-04 su bulk import, komponentni inventar servera i RMA. Garancije pripadaju R1-15, logičke veze R1-05; ova dopuna ih ne uvodi.

Devet acceptance kartica je u docs/stories/PYXIS_R104_User_Stories.md. Četvrti simulirani sprint koristi D10–D12; ti nazivi nisu stvarni datumi rada ili dokaz timskog odobrenja.

## Vertikalna implementacija

- Domain/Assets: Asset, LifecycleStatus, AssetComponent, RmaCase i append-only AssetChange.
- Application/Assets: AssetsService, ComponentsService, RmaService, AssetChanges i persistent AssetPlacementCatalog; eksplicitni Racks-owned IPhysicalAssetLocations i lifecycle callback.
- Database/Assets: assets schema, repozitorijum, unique code/nullable serial, one-active-RMA index, FK i migration backfill.
- API: tanki AssetsEndpoints, DTO u AssetsV1.cs, regenerisan OpenAPI i TypeScript.
- React: inventarska tabela, bounded search/filter/paging, metadata editor, lifecycle, komponente, RMA, istorija i stvarni CSV preview/import.

## Poslovna i transakciona pravila

Received → Installed → Operational; Installed/Operational → Maintenance, Maintenance → Operational. Povlačenje prihvatljivog aktivnog uređaja daje Retired; Retired → Decommissioned je terminalno. RMA: Open → Shipped → Resolved, a uređaj Maintenance → InRepair → Received. Povrat zahteva eksplicitnu novu instalaciju. Aktivni RMA blokira ručni status/povlačenje. Version se proverava na edit/status/RMA operacijama.

Asset code i opcioni serial su Trim/uppercase, globalno unique. Visina je 1–60U, masa decimal(12,2), nenegativna, najviše 9999999999.99. Instalirane dimenzije i namena moraju ostati kompatibilne; edit ne menja OwnerTenant/ReceivedAt. Klijent ne bira tenant. Dekomisija ne briše istoriju.

Svi write use-case-ovi dele DB transaction advisory lock sa R1-01–03. Provera statusa/roditelja/U/masa, lifecycle, placement, audit i istorija završavaju u istoj transakciji. Stari rack install/move/fulfil endpoint-i pozivaju isti lifecycle callback. Neuspešan upis ili konflikt poništava sve promene.

## Bezbednost i granice

Asset inventar je platform operativni katalog, zahteva assets:read/manage; tenant profili ga nemaju. Fizička lokacija dodatno proverava infrastructure prava i zone ACL. Own reservation/placement tokovi nastavljaju da proveravaju verifikovani tenant. JWT production ostaje fail-closed; pun IAM nije deo ovog proširenja.

Migracija AssetsLifecycle prvo backfill-uje postojeće placement snapshot-e, pa dodaje FK. Nepoznati originalni tip ostaje Other i kod LEGACY-{uuid}; administrator može klasifikovati uređaj metadata editorom. Legacy ReceivedAtUtc preuzima poznati InstalledAtUtc kao migration fallback; to nije dokaz originalnog prijema. Ranija istorija se ne izmišlja. Test nadogradnje početne baze proverava očuvanje visine, mase, tenant-a i jedne fizičke lokacije.

CSV transport je tipizovan JSON nakon lokalnog parsiranja; najviše 1 MB fajl, 100 redova; batch je atomaran. Komponente: najviše 100 po serveru, quantity 1–1024, slot unique po asset-u, serial unique kada postoji; izmene u Received/Maintenance. Inventar/istorija/RMA imaju bounded DB paging. Placement picker skenira bounded candidate stranice i vraća najviše 100 autorizovanih operativnih rack-ova posle ACL/parent filtera; finije brave i bulk capacity projection ostaju dokumentovan dug.

## Dokaz

AssetRulesTests, AssetAcceptanceTests, csv.test.ts i assets.spec.ts pokrivaju lifecycle, konkurentni serial, rollback, tenant spoofing, inactive parents, terminalno stanje, komponente, RMA, upgrade i desktop/mobile UI. Izvršeni rezultati i odvojeni review status su u docs/testing/verification.md. Deployment je isključivo lokalni.
