# Kompatibilne stabilne zavisnosti

Status: implemented decision · 2026-10-13; human architecture approval pending.

## Kontekst

Plan zahteva aktuelne stabilne i kompatibilne pakete.

## Odluka

Pinujemo NuGet central versions+lock i npm package-lock. .NET10, Node24, React19/Vite8. TypeScript6.0.3 je najnoviji kompatibilan sa typescript-eslint8.71.2 (<6.1); ne uvodimo TS7 uz peer konflikt. EF Relational je eksplicitno10.0.12 da izbegne runtime mismatch Npgsql/Design tranzitivnih verzija.

## Posledice

Registry/peer/engine provera i npm/NuGet advisory komande imaju stvarne lokalne rezultate. OpenAPI tipove generiše mali Python generator jer openapi-typescript7 peer zahteva TS5. Framework/package nadogradnje prolaze isti full gate.
