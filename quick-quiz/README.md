# Quick Quiz

Modern examination platform for course quizzes, scheduled tests, randomized attempts, autosave, server-authoritative timing, automatic grading and review workflows.

## Principles

- light-first, premium academic UI; dark mode supported
- custom design system, not a generic generated dashboard
- frontend feature architecture with explicit public APIs and import boundaries
- backend modular Clean Architecture with domain/application/infrastructure/http boundaries
- one primary responsibility per file
- server-authoritative exam state, timing, submission and grading
- immutable attempt snapshots
- progressive autosave: local recovery + server persistence
- anti-cheat as auditable signals, never fake guarantees
- latest stable dependencies only; no alpha/beta/rc/canary unless explicitly documented

## Monorepo target

```text
quick-quiz/
├── apps/
│   ├── web/
│   └── api/
├── packages/
│   ├── ui/
│   ├── contracts/
│   ├── config/
│   └── testing/
├── docs/
│   ├── PRODUCT_SPEC.md
│   ├── ARCHITECTURE.md
│   ├── DESIGN_SYSTEM.md
│   ├── DATA_MODEL.md
│   └── TERRA_PROMPT.md
├── docker/
├── package.json
└── pnpm-workspace.yaml
```

## Runtime baseline

- Node.js 24 LTS
- pnpm 12
- TypeScript 5.9 (the latest stable version supported by the lint toolchain)

See `docs/TERRA_PROMPT.md` for the implementation brief.

## Local runtime

```bash
cp .env.example .env
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
# load runtime settings for the development processes in this shell
set -a; source .env; set +a
pnpm --filter @quick-quiz/api dev
pnpm --filter @quick-quiz/web dev
```

The development administrator is configured by `ADMIN_SEED_EMAIL` and
`ADMIN_SEED_PASSWORD`. The supplied defaults are for local development only.

## Serverless runtime

Quick Quiz does not require a continuously running worker. Attempt expiry is
server-authoritative and finalized lazily:

- every request against a concrete attempt checks its `expiresAt` before a write;
- starting/resuming an exam finalizes an expired previous attempt first;
- authenticated monitoring, grading and result traffic runs a bounded expiry
  maintenance batch;
- maintenance is throttled per warm serverless instance and processes at most 20
  due attempts per pass, sequentially.

This keeps correctness independent from process lifetime and avoids relying on
in-memory timers or a permanently running worker.

### PostgreSQL / Aiven Free

The API uses Prisma 7 with the `pg` driver adapter. Runtime pooling defaults are
intentionally conservative for small managed PostgreSQL plans:

```env
DB_POOL_MAX=1
DB_CONNECT_TIMEOUT_MS=5000
DB_IDLE_TIMEOUT_MS=5000
```

For Aiven Free, keep `DB_POOL_MAX=1` unless you deliberately move to a larger
plan. The free service has a small direct-connection budget and does not provide
PgBouncer, so serverless function concurrency must also be kept modest. Reserve
connection headroom for migrations, administration and Aiven's own service
management instead of sizing application concurrency up to the advertised
PostgreSQL maximum.

Use the Aiven Service URI as `DATABASE_URL` and keep TLS required (`sslmode=require`).
Database migrations should run as a deployment/release step, not from every
serverless function invocation.

Aiven Free is suitable for development, demos and light usage. For sustained
production traffic, prefer a plan that provides more resources and connection
pooling, or move to a database service designed for high-concurrency serverless
connections.
