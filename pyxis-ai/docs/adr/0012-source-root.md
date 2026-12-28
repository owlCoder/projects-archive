# ADR0012 · zajednički src koren

## Kontekst

Na zahtev vlasnika repozitorijuma produkcioni kod dobija zajednički `src/` koren.
Ova odluka zamenjuje raspored projekata iz ADR0010; podela slojeva i servisa ostaje.

## Odluka

- Slojevi su u `src/{Domain,Contracts,Application,Database,Infrastructure}`.
- Aplikacije su u `src/apps/{api,web}`; unutrašnja struktura web aplikacije ostaje
  u njenom `src/` folderu.
- `tests/`, `scripts/`, `docs/`, solution, centralna .NET konfiguracija i npm
  workspace/lockfile ostaju u korenu repozitorijuma.
- Ažurirane su solution/test reference, npm workspace i razvojne skripte.
  Vite i Playwright i dalje koriste korensku `.env` konfiguraciju i `.local`
  direktorijum za rezultate. Putanje aplikacija dele se kroz `scripts/dev/env.py`.

## Posledice

Koren repozitorijuma odvaja produkcioni kod od testova, alata i dokumentacije.
Assembly imena, namespace-i, zaključane verzije, migracije i javni ugovori ostaju
isti. Raniji sprint dnevnici, verifikacije i ADR-ovi opisuju tadašnje putanje;
važeći vodiči i komande koriste novi raspored.
