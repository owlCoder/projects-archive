# Vreme, jedinice i rezervacije

Status: implemented decision · 2026-10-13; human architecture approval pending.

## Kontekst

U i vremenski intervali imaju različite granice i pravila.

## Odluka

U1 je dno, U interval je uključiv; rack ima 1–60U. Vreme je DateTimeOffset UTC i half-open [From,Until). Potvrđene rezervacije blokiraju overlap u U i vremenu; stalni placement blokira i buduće rezervacije. Masu proveravamo decimal aritmetikom.

## Posledice

Fulfil je moguć samo u aktivnom periodu. Istekle rezervacije ostaju istorija i ne troše trenutni kapacitet. Predlozi koriste niži centar mase i nepoznata masa daje unavailable. RequestKey je persisted po actor-u za rezervacije; install/move imaju prirodnu idempotentnost iste asset pozicije. Nema opšteg Idempotency-Key cache-a ili automatskog ponavljanja konflikta.

Persisted reservation retry se pronalazi pre status/time admission provera; aktuelne auth/zone ACL provere i identičan payload ostaju obavezni. Expiry ili closed site ne proizvode drugi zapis.
