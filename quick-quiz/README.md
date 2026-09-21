# Quick Quiz

Modern examination platform for course quizzes, scheduled tests, randomized attempts, autosave, server-authoritative timing, automatic grading and review workflows.

> Status: architecture/specification skeleton. Feature implementation is intentionally delegated to the local implementation agent after the architecture is fixed.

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
- TypeScript 7

See `docs/TERRA_PROMPT.md` for the implementation brief.