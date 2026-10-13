# Tenant granica

Tenant-safe API je `/api/v1/my/rack-reservations` (list/get/create/cancel/fulfil) i `/my/rack-placements/{id}/move`. Zahteva verifikovani subject+tenant_id+reservations:own. TenantId ne postoji u body DTO-u; nepoznata JSON polja su odbijena. Persistence upit za own ID uključuje TenantId, pa tuđi ID daje isti 404 kao nepostojeći. Own list total broji samo sopstvene zapise.

Shared infrastructure read/manage ima eksplicitna prava. Role/X-Tenant-Id HTTP header ne menja principal. Controlled/Critical zone ograničava čak i infrastrukturnog korisnika bez dodatnog prava/uloge. Frontend profile switch je razvojni simulator; backend policy ostaje obavezan.

Production JWT testovi proveravaju potpis, issuer, audience, expiry, unsigned token, odsustvo auth konfiguracije i odbijanje dev header-a. Development tenant profili su fixture identiteti; ne predstavljaju registraciju korisnika.

R1-04 globalni operativni katalog zahteva assets:read/manage; tenant profili ga nemaju. AssetInput ne sadrži OwnerTenant; spoofing polja odbija strict JSON. Trusted owner snapshot ostaje u bazi/placement portu, a fizička lokacija proverava infrastructure/zone ACL.
