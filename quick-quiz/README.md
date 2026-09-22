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
# separate terminal: runs durable expiry polling through the protected API operation
pnpm --filter @quick-quiz/worker dev
```

The development administrator is configured by `ADMIN_SEED_EMAIL` and
`ADMIN_SEED_PASSWORD`. The supplied defaults are for local development only.
Set a unique `WORKER_TOKEN` in every environment; the worker sends it to the
internal expiry endpoint and never exposes it to browser clients.
