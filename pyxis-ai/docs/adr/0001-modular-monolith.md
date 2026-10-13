# Modularni monolit

Status: implemented decision · 2026-10-13; human architecture approval pending.

## Kontekst

Za R1-01–03 potrebne su jasne granice, uz jednostavno lokalno pokretanje.

## Odluka

Zasebni .NET slojevi; feature folderi Sites/Spaces/Racks; API composition root; React feature folderi. Domain i Contracts nemaju persistence/HTTP zavisnosti, Application ne referencira Database/Infrastructure.

## Posledice

Slojevi su provereni assembly testovima. Minimalna odstupanja od predložene strukture: kohezivni Models/Service/Interfaces fajlovi umesto praznih kategorija Commands/Queries; DI u Program.cs; environment/access policy su kolone Zone umesto odvojenih tabela sa istim životnim ciklusom. Ne uvodimo mediator ili mikroservise.
