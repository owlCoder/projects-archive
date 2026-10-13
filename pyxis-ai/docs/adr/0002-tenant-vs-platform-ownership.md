# Platform i tenant vlasništvo

Status: implemented decision · 2026-10-13; human architecture approval pending.

## Kontekst

Fizička infrastruktura je deljena; rezervacija može biti privatna.

## Odluka

Site/Facility/Building/Room/Zone/Rack nemaju TenantId. TenantId rezervacije dolazi isključivo iz verifikovanog principal-a, uz reservations:own. Own queries filtriraju tenant u persistence-u. Asset vlasništvo dolazi iz asset port-a. Admin operacije zahtevaju infrastructure prava.

## Posledice

JWT produkcioni adapter fail-closed; test auth je samo Development. Zone policy zahteva i permission i dopuštenu ulogu. Audit beleži actor tenant odvojeno od opsega same operacije. Nema lokalnog IAM-a.
