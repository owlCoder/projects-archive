# Granica asset modula

Status: superseded by ADR0008 for R1-04 implementation; initial implemented decision · 2026-10-13; human architecture approval pending.

## Kontekst

R1-04 nije implementiran; rack placement zahteva autoritativne dimenzije.

## Odluka

IAssetCatalogPort daje AssetPlacementContract: visina, decimal kg, namena, lifecycle, tenant. Klijent šalje samo AssetId i startU. Dev adapter ima pozitivne, decommissioned, unknown mass i unavailable ishode. Production adapter prijavljuje unavailable.

## Posledice

Placement je fizički snapshot; ne menja asset lifecycle. Move odbija promenjene dimenzije/masu/vlasništvo do eksplicitnog usaglašavanja. Globalni AssetId unique sprečava dve fizičke lokacije. Napajanje/hlađenje zahtevaju budući admission ugovor, bez lažnog kapaciteta u ovom UI-ju.
