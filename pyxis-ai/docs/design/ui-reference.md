# UI reference i primenjene odluke

Korisnik je tražio praktičan UI sa manje generičkog AI izgleda. Pregledane javne reference 2026-10-13:

- [Carbon data table](https://v10.carbondesignsystem.com/components/data-table/usage/): tabela kao glavni pregled, toolbar pretraga/filter, pagination, zbijeni redovi.
- [Carbon global header](https://v10.carbondesignsystem.com/patterns/global-header/): dosledan shell i navigacija; kratak kontekst aktivnog prikaza.
- [NetBox device model](https://netbox.readthedocs.io/en/stable/models/dcim/device/) i [rack model](https://netbox.readthedocs.io/en/stable/models/dcim/rack/): infrastrukturna hijerarhija, inventarski podaci i rack/U kontekst.

PYXIS zadržava sopstveni kod i izgled: svetla siva osnova, plavi linkovi/primarne akcije, jednostavan sidebar, manje naslove i bez velikih promotivnih kartica. Lokacije/oprema koriste podatkovne tabele. Detalj opreme ima lifecycle/components/RMA/history tabs, stvarne lokacijske labels, kontrolisane akcije i collapsible forme. Status ima tekst, greške stable kod, a tabovi keyboard navigaciju. UI permissions pomažu korisniku; server je authorization boundary.

Playwright je stvarno snimio Sites/Assets na 1440px i Assets na 390px; proverio je odsustvo horizontalnog overflow-a dokumenta. Tabele zadržavaju sopstveni scroll za uski prikaz. Evidencija je u docs/demos/assets i .local/e2e. Reference su smernice za organizaciju, ne kopija tuđeg dizajna ili asset-a.
