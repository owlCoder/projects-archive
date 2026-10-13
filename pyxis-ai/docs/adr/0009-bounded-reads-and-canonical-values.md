# ADR0009 · bounded reads i kanonske vrednosti

Implemented 2026-10-13; human review PENDING. Završni review zahteva DB paging pre učitavanja zone placements/assets, bounded reservation history i limit target rack-ova posle ACL/parent status provere.

ZoneInventoryReader prima page/size; repozitorijum prvo Count/Skip/Take rack-ova, pa se učitavaju samo njihove lokacije i asset reference. Promena namene zone iterira sve bounded stranice u istoj write transakciji, pa oprema izvan prve stranice nije preskočena.

Rack layout i capacity čitaju Confirmed rezervacije koje sadrže odabrani AsOfUtc, uz half-open semantiku. GET rack reservations vraća Page<ReservationDto> sa server bound 1–100, dok UI koristi 25 i nezavisan history pager. Own reservations koriste DB paging sa verified TenantId filterom. Ovo je pre-release promena ranijeg array response-a; consumer acceptance PENDING.

Target picker čita candidate batch-eve do 100, proverava parent status i zone ACL, pa ograničava rezultat na 100. Read transakcija je RepeatableRead; svaki batch ima bounded cache zone metadata. Snapshot je savet, a write admission ponovo proverava uslove pod bravom.

Reservation TimeWindow kanonizuje UTC na mikrosekunde pre validacije/upisa/poređenja. PostgreSQL ne čuva .NET poslednju 100 ns cifru; ranije je isti RequestKey mogao dati false IDEMPOTENCY_KEY_REUSED. Interval koji se normalizacijom svodi na nulu je odbijen. Tri ulazne preciznosti imaju failing-before/passing-after API dokaz.

Nova CanonicalInventoryAndReadIndexes migracija dodaje reservation window index i normalizuje legacy asset Code na uppercase pod istom DB advisory bravom. ID/FK/tenant/dimenzije/status ostaju sačuvani, Version raste radi stale client zaštite; tehnička normalizacija nije lažni istorijski poslovni događaj. Nema lokalnih case-fold kolizija. Ako postoje u drugoj bazi, unique constraint poništava migraciju; podaci se ne brišu. Down uklanja indeks, kanonske kodove zadržava. Originalne već primenjene migracije se ne menjaju.
