# askely

Monorepo za **askely**. Spojeno iz dva ranije odvojena repoa (juni 2026).

## Struktura

| Folder | Šta je | Stack |
|---|---|---|
| [`web/`](web/) | Frontend (klijent) | React + Vite + TypeScript |
| [`api/`](api/) | REST API (MySQL) | Express + TypeScript |

`api/DB_Upiti.sql` sadrži šemu/upite baze.

## Pokretanje

```bash
cd api && cp .env.example .env && npm install && npm run dev
cd ../web && npm install && npm run dev
```

> Tajne (`.env`) nisu u repou — vidi `.env.example`.
