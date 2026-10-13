# Model i persistence

Pet logičkih PostgreSQL shema: sites, spaces, racks, assets, platform_audit. UUID identiteti; canonical Trim/uppercase codes; unique Site/Region globalno, Facility/Building/Room/Zone/Rack kod u parent scope-u; parent FK Restrict. Reparent nije podržan.

Version je optimistic concurrency token za edit/status. ContinuityPlan je append-only revision istorija. EnvironmentLimits je immutable domain value sa C/% parovima, persistence kolone u Zone. Access politika je deo istog zone agregata. Expansion AppliedRoomId čuva rezultat idempotentne primene.

RackReservation ima owner scope, tenant (ako own), actor/request key i UTC period. RackPlacement ima globalno jedinstven AssetId, visinu/masu/tenant snapshot i fizičku lokaciju. AuditRow beleži actor, actor tenant, operation scope, action, resource, UTC, correlation i outcome u istoj transakciji.

Početna migracija `20261013061614_InitialR1` pravi sve FK/unique/check constraints. U overlap i admission pravila izvršavaju se aplikaciono pod DB advisory bravom. Sve nove migracije se proveravaju iz prazne test baze.

AssetsLifecycle migracija backfill-uje postojeće placement snapshot-e pre asset FK. Assets/Components imaju nullable unique serial, asset code global unique, slot unique po asset-u; RMA partial unique dopušta jedan aktivan zahtev po asset-u. AssetChanges su append-only događaji sa actor/UTC/correlation i ne brišu se pri dekomisiji. Initial→Assets upgrade i prazna baza su stvarno testirani.

CanonicalInventoryAndReadIndexes je treća migracija: window index i upper-case correction legacy codes/Version, bez promene njihovog identiteta ili locational snapshots. Reservation intervali se kanonizuju na PostgreSQL mikrosekundnu preciznost pre upisa.
