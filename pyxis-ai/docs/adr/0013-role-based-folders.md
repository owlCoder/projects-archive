# ADR0013 · folderi prema ulozi tipa i modulu

## Kontekst

Na zahtev vlasnika repozitorijuma, organizacija prati nastavni primer
**Logger Blogger** iz FTN predmeta Elementi razvoja softvera. Application moduli
su do sada u istom folderu držali interfejse repozitorijuma i integracija,
servise, mapiranja i provere pristupa. Domain je mešao entitete, enum tipove,
value objekte i pravila, a Database EF konfiguracije i repozitorijume.
`Contracts/Common.cs` je zajedno sadržao DTO zapise i `IResourceDto`.

Ova odluka dopunjuje ADR0010 i ADR0012. Zajednički `src/` koren, projekti,
zavisnosti slojeva i vlasništvo modula ostaju važeći.

## Odluka

Prvo se bira uloga tipa, zatim postojeći poslovni modul gde je primenljivo:

```text
src/
  Domain/
    Models/{Sites,Spaces,Racks,Assets}/
    Enums/{Sites,Spaces,Racks,Assets}/
    ValueObjects/{Spaces,Racks}/
    Rules/Racks/
    Exceptions/
    Security/
    Shared/
  Application/
    Interfaces/
      Repositories/{Sites,Spaces,Racks,Assets}/
      Integrations/{Sites,Spaces,Racks,Assets}/
      Policies/{Sites,Spaces}/
      Auditing/
      Persistence/
      Security/
    Services/{Sites,Spaces,Racks,Assets}/
    Authorization/
    Policies/{Sites,Spaces}/
    Queries/Racks/
    Integrations/{Racks,Assets}/
    Mappings/{Sites,Spaces,Racks,Assets}/
    Extensions/{Sites,Racks}/
    Auditing/{Actions,History,Models}/
    Shared/
  Database/
    Repositories/{Sites,Spaces,Racks,Assets}/
    Configurations/{Sites,Spaces,Racks,Assets,Auditing,Shared}/
    Models/Auditing/
    Auditing/
    Queries/
    Persistence/
    Migrations/
  Infrastructure/
    Authentication/{Claims,Development}/
    Integrations/{Assets,Identity,Reservations}/
    Auditing/
  Contracts/
    {Sites,Spaces,Racks,Assets}/
    Integration/
    Interfaces/
    Shared/
```

- Svi interfejsi imaju zaseban fajl u `Interfaces/`, bez implementacija u tom
  folderu. Novi interfejs se uvodi samo kada postoji stvarna granica, kao do sada.
- Servisi idu u `Services/<Modul>/`; query reader-i u `Queries/<Modul>/`,
  međumodulski adapteri u `Integrations/<Modul>/`. Implementacije poslovnih
  policy portova su u `Policies/`, a provere aktera/pristupa u `Authorization/`.
- Domenski entiteti su u `Models/`, enum tipovi u `Enums/`, value objekti u
  `ValueObjects/`, a stateless poslovni algoritmi u `Rules/`. `ZoneAccessPolicy`
  je value objekat: immutable record sa kanonskom listom dozvoljenih rola.
  `Entity` i `RuleKind` su zajednički tipovi u korenu svoje kategorije.
- EF konfiguracija, repozitorijumi i audit model imaju zasebne foldere.
  `Persistence/` sadrži context, design-time factory i unit of work.
- DTO zapisi ostaju grupisani po modulu. `IResourceDto` je izdvojen iz
  `Common.cs` bez promene deklaracije; zajednički DTO-i i vocabulary su u `Shared/`.
- Namespace označava postojeći **logički modul**, a folder fizičku ulogu.
  Na primer, `Application/Interfaces/Repositories/Sites/ISitesRepository.cs` i
  `Application/Services/Sites/SitesService.cs` zadržavaju
  `Pyxis.Application.Sites`. Ne uvodimo global using fajlove niti dodatne
  projektne zavisnosti radi samog premeštanja.

## Posledice

Interfejs i njegova implementacija mogu se pronaći po ulozi bez mešanja u istom
folderu; moduli ostaju vidljivi u svakoj kategoriji. API već ima zasebne
`Composition/`, `Endpoints/`, `Http/` i `Development/` foldere, a web feature
granice su uređene u ADR0011, pa ih ova izmena ne premešta.

Premešteno je 158 C# fajlova. Sadržaj 157 je identičan polaznom commitu;
jedina izmena sadržaja je izdvajanje postojećeg `IResourceDto` u novi fajl.
Javni tipovi, namespace-i, assembly imena, HTTP rute, JSON, OpenAPI/TypeScript
snapshot-i i EF migracije se ne menjaju. EF identiteti tipova ostaju stabilni,
pa organizaciona izmena ne zahteva migraciju baze ni regenerisanje ugovora.

Stvarno izvršene provere i status review-a beleže se u
[verifikaciji](../testing/verification.md). Istorijski planovi, sprint dnevnici
i raniji ADR-ovi zadržavaju tadašnje putanje.
