# ADR0011 · granice frontend modula

## Kontekst

Posle razdvajanja stranica iz ADR0010, `App.tsx` je i dalje spajao providere,
navigaciju i rute. `shared/api/hooks.ts` je definisao i auth/UI kontekste, dok su
stranice uvozile opcije iz komponente forme. Shared UI test je uvozio rack feature.

## Odluka

- `app/App.tsx` sastavlja providere; `AppShell.tsx` drži navigaciju i obaveštenja,
  `AppRoutes.tsx` rute i početno preusmeravanje, a `development.ts` demo profile.
- `shared/auth/` drži `ActorContext`, `usePermissions` i korišćene UI dozvole.
  Demo identitet bira se eksplicitno u `App`; kontekst bez providera ima praznu vrednost.
- `shared/api/hooks.ts` drži upite i komande; `NotifyContext` pripada `shared/ui/`.
- `shared/forms/fields.ts` definiše polja i opcije bez zavisnosti od React komponenti.
  `features/assets/assetOptions.ts` je zajednički izvor tipova opreme i namena za
  forme i CSV validaciju.
- Rack UI testovi nalaze se uz `RackUGrid`. ESLint zabranjuje da `shared` uvozi
  `features` ili `app`, uključujući testove.
- Uklanjaju se nekorišćen `eslint-plugin-react-refresh`, dve nekorišćene UI
  konstante dozvola i CSS klasa `u-row` bez potrošača. Ostali paketi zadržavaju
  zaključane verzije i platformsku metadata u lockfile-u.

## Posledice

Rute, payload-i, validacioni skupovi i izgled ostaju isti. Backend, migracije i
javni ugovori nisu menjani. Razvojni i unavailable adapteri imaju aktivne DI/test
potrošače i zadržani su. Stvarni rezultati provera su u
[verification.md](../testing/verification.md); ljudski review je PENDING.
