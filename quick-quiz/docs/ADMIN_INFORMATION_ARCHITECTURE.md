# Admin information architecture

Quick Quiz is organized around two practical hierarchies instead of flat CRUD screens.

## Primary teaching workflow

The default workflow for an assistant is:

`Predmet → Banka pitanja → Šablon → Test → Ocenjivanje → Rezultati`

Open access is the normal/default mode. The assistant does **not** maintain a roster before every test. A student enters student index, first name, last name and the optional test passcode. The system creates or reuses the Student record and associates the activity with the relevant subject automatically.

Restricted rosters remain an optional mode for cases where only preselected students may access a session.

## Subject hierarchy

Admin data should be grouped by subject wherever that improves comprehension:

```text
Predmet
├─ Banka pitanja
│  └─ Oblast
│     └─ Pitanje / revizija
├─ Šabloni testova
│  └─ Verzija šablona
├─ Testovi i termini
│  └─ Test
│     ├─ Praćenje uživo
│     ├─ Ocenjivanje
│     └─ Rezultati
└─ Evidentirani studenti
```

Flat tables remain useful for search/filter-heavy operations, but the overview should make the hierarchy obvious.

## Student hierarchy

`/admin/students` is a directory of students automatically observed through real test activity, not a mandatory pre-test data-entry step.

Student detail is a dossier:

```text
Student
├─ Predmet
│  └─ Test / termin
│     └─ Pokušaj
│        ├─ Pitanja i odgovori
│        ├─ Ocenjivanje i povratna informacija
│        └─ Aktivnost / neutralni signali
```

A student index is the stable identity used to prevent accidental duplicate attempts within a session. Name and surname are presentation data and must not create a second identity for the same normalized index.

## UX principle

When several records belong to a natural parent, prefer a collapsible tree/hierarchy for context and a dense table for global search. Avoid forcing assistants to mentally join unrelated flat screens.
