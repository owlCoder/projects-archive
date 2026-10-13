# Kontekst

Ovaj repo realizuje fizičku infrastrukturu iz §7 R1-01–04 ERS specifikacije. Vodi region→site→facility→building→room→zone→rack, prostorne rezervacije i fizičke asset reference. Trajni asset lifecycle/komponente/RMA pripadaju Assets modulu. R1-06/07 energetika/hlađenje i R1-08/09 identitet su spoljašnje buduće integracije. Lokalni development adapter omogućava dokaz ponašanja bez imitacije produkcionih servisa.

Jedini deployment koji je pripremljen je lokalni Docker PostgreSQL i loopback API/web. GitHub CI je pipeline za verifikaciju; nema Aiven, Vercel ili cloud deployment konfiguracije.
