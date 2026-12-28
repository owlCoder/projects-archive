# Sheme i konkurentni upisi

Status: implemented decision · 2026-10-13; human architecture approval pending.

## Kontekst

Status roditelja i U overlap moraju biti dosledni pri paralelnim HTTP zahtevima.

## Odluka

Jedna PostgreSQL baza/DbContext sa shemama sites/spaces/racks/platform_audit. Svaki write počinje transakciju i uzima pg_advisory_xact_lock(2026101301), pa čita statuse, proverava invarijante i atomarno upisuje promenu+audit. Read agregati koriste RepeatableRead.

## Posledice

DB-wide brava radi između API instanci i izbegava deadlock redosled roditelja/rack-a. Cena je serijalizacija svih R1 mutacija; nije dizajn za veliki throughput. Race testovi pokazuju jedan U winner, jedan asset placement i ponovno čitanje zatvorenog parent-a nakon čekanja. Direktan SQL van ovog write boundary-ja nije podržan aplikacioni put.
