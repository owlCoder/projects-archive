# ADR 004 — Otvoren pristup i automatsko evidentiranje studenata

Status: prihvaćeno

## Kontekst

Quick Quiz se koristi na predmetima sa velikim brojem studenata. Asistent ne treba da ručno unosi ili održava 100–150 studenata po predmetu samo da bi zakazao test.

Glavni tok proizvoda je:

`Predmet → Baza pitanja → Šablon → Test/termin → Link + šifra → Rad studenata → Ocenjivanje → Rezultati`

## Odluka

Podrazumevani način pristupa testu je **otvoren pristup sa samostalnim evidentiranjem**.

Student pri ulasku unosi:
- ime;
- prezime;
- broj indeksa;
- šifru testa, ako je uključena.

Broj indeksa se normalizuje i predstavlja stabilan identifikator studenta u sistemu. Ime i prezime su metapodaci za prikaz i izvoz, a ne dodatni pokušaj identiteta.

Ako student još ne postoji, sistem ga kreira tek pri prvom uspešnom pokretanju otvorenog testa i automatski ga povezuje sa predmetom. Pogrešna šifra ili zatvoren termin ne smeju da kreiraju studentski zapis.

Ako student već postoji, koristi se postojeći zapis. Za isti test važe normalna pravila broja pokušaja i nastavka aktivnog pokušaja.

## Ograničen pristup

Režim sa unapred izabranim studentima ostaje kao opciona mogućnost za slučajeve kada je potreban zatvoren spisak.

U postojećem modelu vrednost `ALL_ACTIVE_ENROLLMENTS` privremeno se koristi kao skladišni naziv za otvoren pristup, dok UI i poslovna pravila koriste termin **Otvoren pristup**. `SELECTED_STUDENTS` predstavlja ograničen pristup. Kasnija migracija može preimenovati enum bez promene ponašanja proizvoda.

## Modul Studenti

`/admin/students` nije preduslov za rad testa i nije primarno mesto za ručni unos.

Njegova uloga je studentski dosije koji se puni kroz stvarne aktivnosti. Detalji se grupišu hijerarhijski:

`Predmet → Test/termin → Pokušaj → Pitanja i odgovori / Aktivnost`

Dosije prikazuje istoriju pokušaja, statuse, poene, odgovore, povratne informacije i neutralne signale aktivnosti. Tačni odgovori, server-only grading snapshot i interne rubrike ne izlažu se studentskim API-jima.

## Ostali hijerarhijski prikazi

Kada domen prirodno ima odnos roditelj–dete, CMS treba da grupiše podatke umesto da pravi dugačke nepovezane tabele. Poželjni obrasci su:
- student → predmet → test → pokušaj;
- predmet → šabloni/testovi/pitanja;
- pitanje → revizije;
- šablon → verzije → pravila;
- test → pokušaji → događaji.

Tree/detail prikaz ne zamenjuje pretragu i tabelarne liste kada su one pogodnije za operativni rad.

## Uvoz pitanja

Baza pitanja podržava server-authoritative JSON preview/confirm tok. JSON može biti pripremljen ručno ili generisan pomoću GPT-a, zatim vezan za izabrani predmet i objavljen tek nakon validacije.

## Objavljivanje rezultata

Nakon završetka ocenjivanja asistent može da objavi rezultate. Javna stranica koristi stabilnu putanju oblika:

`/<predmet>/<slug-testa>/rezultati`

Javni prikaz sadrži broj indeksa, poene i procenat, ali ne sadrži ime/prezime, studentske odgovore, tačne odgovore, rubrike, AI metapodatke ili audit podatke.
