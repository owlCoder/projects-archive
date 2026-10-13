# Model i persistence

Četiri logičke PostgreSQL sheme: sites, spaces, racks, platform_audit. UUID identiteti; canonical Trim/uppercase codes; unique Site/Region globalno, Facility/Building/Room/Zone/Rack kod u parent scope-u; parent FK Restrict. Reparent nije podržan.

Version je optimistic concurrency token za edit/status. ContinuityPlan je append-only revision istorija. EnvironmentLimits je immutable domain value sa C/% parovima, persistence kolone u Zone. Access politika je deo istog zone agregata. Expansion AppliedRoomId čuva rezultat idempotentne primene.

RackReservation ima owner scope, tenant (ako own), actor/request key i UTC period. RackPlacement ima globalno jedinstven AssetId, visinu/masu/tenant snapshot i fizičku lokaciju. AuditRow beleži actor, actor tenant, operation scope, action, resource, UTC, correlation i outcome u istoj transakciji.

Početna migracija `20261013061614_InitialR1` pravi sve FK/unique/check constraints. U overlap i admission pravila izvršavaju se aplikaciono pod DB advisory bravom. Sve nove migracije se proveravaju iz prazne test baze.
