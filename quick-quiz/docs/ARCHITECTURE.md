# Architecture

## 1. Architectural intent

Quick Quiz should stay small enough to understand and strict enough not to decay into a collection of god files.

The codebase must optimize for:
- clear feature ownership;
- explicit dependency direction;
- easy testing;
- small files with one primary responsibility;
- replaceable infrastructure;
- predictable student exam behavior under failure/reconnect;
- the ability to review architecture mechanically with lint/tests.

Clean Architecture and SOLID are constraints, not ceremony. Do not create interfaces, DTOs or classes that have no real boundary or behavior.

## 2. Target repository structure

```text
quick-quiz/
├── apps/
│   ├── web/
│   │   ├── src/
│   │   ├── public/
│   │   └── package.json
│   ├── api/
│   │   ├── src/
│   │   ├── prisma/
│   │   └── package.json
│   └── worker/
│       ├── src/
│       └── package.json
├── packages/
│   ├── ui/
│   ├── contracts/
│   ├── config/
│   └── testing/
├── docs/
├── docker/
├── package.json
└── pnpm-workspace.yaml
```

`apps/worker` can stay intentionally small. Its first responsibility is reliable attempt-expiry finalization. PostgreSQL-backed jobs are preferred over an in-memory timer for durable production behavior.

## 3. Frontend architecture

### 3.1 Layers

Inside `apps/web/src`:

```text
src/
├── app/
│   ├── providers/
│   ├── router/
│   ├── layouts/
│   ├── styles/
│   └── App.tsx
├── pages/
├── widgets/
├── features/
├── entities/
└── shared/
```

Dependency direction:

```text
shared <- entities <- features <- widgets <- pages <- app
```

A layer may import only itself and layers to its left/lower level.

### 3.2 Meaning of layers

#### `app`
Composition root only:
- router creation;
- global providers;
- error boundaries;
- theme initialization;
- query client;
- global CSS token imports.

No business logic.

#### `pages`
Route-level composition. A page coordinates widgets/features but must not implement complex business behavior.

A healthy page is typically tens of lines, not hundreds.

#### `widgets`
Large reusable composition units:
- `CmsShell`
- `StudentExamShell`
- `QuestionNavigator`
- `ExamTopbar`
- `SessionLiveOverview`
- `QuestionEditorPanel`

Widgets may compose features/entities but do not own domain rules.

#### `features`
User actions/use cases on the frontend:
- `exam-access`
- `exam-taking`
- `exam-submit`
- `exam-autosave`
- `anti-cheat-monitoring`
- `question-create`
- `question-edit`
- `question-publish`
- `template-builder`
- `session-schedule`
- `session-passcode`
- `grading-review`
- `results-export`
- `roster-import`

A feature owns API hooks, local state and UI specific to that action.

#### `entities`
Stable business display/model concepts:
- subject;
- student;
- question;
- exam-template;
- exam-session;
- attempt;
- result.

Keep these light. Do not reproduce backend domain entities as large OO models in React.

#### `shared`
Generic technical code only:
- API client;
- storage helpers;
- date formatting;
- generic hooks;
- generic types;
- route utilities;
- error formatting.

If a helper mentions "question", "exam" or "student" it probably does not belong in `shared`.

### 3.3 Feature internal structure

Use only folders that add value. Typical feature:

```text
features/exam-taking/
├── api/
│   ├── get-attempt.ts
│   └── save-answer.ts
├── components/
│   ├── ExamQuestion.tsx
│   ├── SingleChoiceAnswer.tsx
│   ├── MultipleChoiceAnswer.tsx
│   ├── ShortTextAnswer.tsx
│   └── LongTextAnswer.tsx
├── hooks/
│   ├── useExamAttempt.ts
│   └── useAnswerDraft.ts
├── model/
│   ├── answer-draft.ts
│   └── exam-taking.types.ts
└── index.ts
```

Do not force every feature to have every folder.

### 3.4 Public feature API

Cross-feature imports must use the feature's public `index.ts`.

Allowed:

```ts
import { ExamAttemptView } from '@/features/exam-taking'
```

Forbidden:

```ts
import { ExamQuestion } from '@/features/exam-taking/components/ExamQuestion'
```

Within a feature, direct internal imports are fine.

Use ESLint boundaries/import rules to enforce this where practical.

### 3.5 File responsibility rule

One file should have one primary reason to change.

Do not create:
- a page plus three major components in one file;
- five repository interfaces in one file;
- unrelated React hooks in one file;
- route schema, handler, service and mapper in one backend file;
- generic `utils.ts` dumping grounds.

Small private helper functions that exist only to support the file's primary component/class are fine.

### 3.6 State management

Preferred hierarchy:
1. server state: TanStack Query;
2. form state: React Hook Form;
3. URL/search state: TanStack Router;
4. ephemeral local component state: React state;
5. local recovery queue: dedicated autosave storage abstraction.

Do not add Redux/Zustand unless a concrete cross-feature client-state problem appears that cannot be cleanly solved with the above.

### 3.7 API client

Use a small typed `fetch` wrapper in `shared/api`.

Requirements:
- credentials included;
- consistent JSON parsing;
- typed error envelope;
- request ID propagation;
- optional abort signals;
- no endpoint strings scattered in components.

Contracts come from `@quick-quiz/contracts` Zod schemas/types.

## 4. Design-system package architecture

`packages/ui` is a real design system, not copied shadcn files.

```text
packages/ui/src/
├── tokens/
│   ├── colors.css
│   ├── spacing.css
│   ├── typography.css
│   ├── radius.css
│   ├── motion.css
│   └── theme.css
├── primitives/
│   ├── Button/
│   ├── TextField/
│   ├── TextArea/
│   ├── Checkbox/
│   ├── Radio/
│   ├── Dialog/
│   ├── Dropdown/
│   ├── Tooltip/
│   ├── Tabs/
│   └── Toast/
├── components/
│   ├── DataTable/
│   ├── EmptyState/
│   ├── StatusBadge/
│   ├── PageHeader/
│   ├── FilterBar/
│   ├── SearchField/
│   ├── SegmentedControl/
│   └── CommandMenu/
├── hooks/
└── index.ts
```

Radix primitives may be used internally for accessibility and behavior, but public UI appearance and API are ours.

Do not expose Radix directly throughout the application.

## 5. Backend architecture

### 5.1 Backend modules

Inside `apps/api/src/modules`:

```text
auth/
subjects/
students/
question-bank/
exam-templates/
exam-sessions/
attempts/
grading/
anti-cheat/
results/
audit/
exports/
```

Each module is a vertical business boundary.

### 5.2 Clean Architecture layers per meaningful module

Example:

```text
modules/question-bank/
├── domain/
│   ├── entities/
│   ├── value-objects/
│   ├── repositories/
│   ├── services/
│   └── errors/
├── application/
│   ├── commands/
│   ├── queries/
│   └── ports/
├── infrastructure/
│   ├── persistence/
│   └── security/
├── http/
│   ├── routes/
│   ├── handlers/
│   └── schemas/
└── question-bank.module.ts
```

Do not create empty folders just to satisfy a pattern.

### 5.3 Dependency direction

```text
domain <- application <- infrastructure
                   <- http
```

Domain must not import:
- Fastify;
- Prisma;
- HTTP types;
- cookies;
- Zod HTTP schemas;
- filesystem;
- queue library.

Application may depend on domain contracts and application ports.

Infrastructure implements persistence/security/queue ports.

HTTP validates and maps requests, invokes application use cases and maps responses.

### 5.4 Domain design

Use rich domain behavior where invariants exist, plain data where they do not.

Good candidates for domain behavior:
- attempt start eligibility;
- attempt status transitions;
- session access rules;
- question publication rules;
- template validation;
- grading score bounds;
- result publication policy.

Do not wrap every primitive in a value object. Create a value object only when it enforces meaningful invariants or normalization, e.g. `StudentIndex`, `Points`, `SessionPasscode` input normalization.

### 5.5 Repositories

Repository interface per aggregate boundary, not one interface per database table and not one mega repository.

Examples:
- `QuestionRepository`
- `ExamTemplateRepository`
- `ExamSessionRepository`
- `AttemptRepository`
- `StudentEnrollmentRepository`

A repository interface lives in domain/application depending on its semantics; Prisma implementation lives in infrastructure.

### 5.6 Application use cases

Prefer explicit use-case handlers over giant services.

Examples:
- `CreateQuestionHandler`
- `PublishQuestionHandler`
- `ScheduleExamSessionHandler`
- `StartAttemptHandler`
- `SaveAnswerHandler`
- `SubmitAttemptHandler`
- `FinalizeExpiredAttemptHandler`
- `GradeChoiceAnswersHandler`
- `ImportAiGradingSuggestionsHandler`

Do not put all attempt behavior into a 1500-line `AttemptService`.

### 5.7 Transactions

Application use cases define transaction boundaries when multiple writes must be atomic.

Critical transactional flows:
- start attempt + snapshot questions + create attempt session;
- submit/finalize + freeze answers + auto-grade choice questions;
- accept grading suggestion + update aggregate result;
- publish results + audit entry.

Expose a unit-of-work/transaction port only where needed; do not make every repository method manually manage transactions.

### 5.8 Concurrency and idempotency

Must handle:
- double-click start;
- duplicate save-answer requests;
- simultaneous manual submit and expiry job;
- duplicate worker jobs;
- passcode retries;
- browser reconnection.

Use database constraints and idempotent state transitions, not only in-memory locks.

Examples:
- unique attempt constraint for `(examSessionId, studentId, attemptNumber)`;
- optimistic/version guard for answer revisions;
- `UPDATE ... WHERE status = IN_PROGRESS` style finalization;
- idempotency key where appropriate.

## 6. Contracts package

`packages/contracts` contains transport-level Zod schemas shared between web and API.

It may contain:
- API request/response schemas;
- enums intentionally exposed over HTTP;
- error envelope schemas;
- pagination/filter schemas.

It must not contain:
- Prisma models;
- backend repository interfaces;
- backend domain entities with methods;
- secrets/grading keys.

API parses requests with contract schemas and produces responses conforming to contracts.

## 7. Worker architecture

`apps/worker` consumes durable PostgreSQL-backed jobs.

Initial jobs:
- `finalize-attempt` at `expiresAt`;
- optional stale-session cleanup.

Worker calls application/use-case boundaries rather than duplicating business logic.

The API must still lazily enforce expiry because background execution can be delayed. The worker provides timely finalization, not the only correctness guarantee.

## 8. Persistence

Use PostgreSQL.

Use Prisma 7.x stable unless the implementation agent proves a better stable alternative and records an ADR. Do not use Prisma 8 release candidates.

Rules:
- migrations committed;
- no `db push` as the normal production workflow;
- UTC timestamps;
- database constraints for critical invariants;
- JSONB only where snapshot/document semantics genuinely fit;
- do not hide the entire domain in untyped JSON.

Attempt snapshots are a justified JSONB use because they must preserve historical presentation/grading documents.

## 9. Authentication/session architecture

### Admin
Use database-backed opaque sessions with a secure HttpOnly cookie.

- password hash: Argon2id;
- cookie: `Secure` in production, `HttpOnly`, `SameSite=Lax`, scoped appropriately;
- rotate session token at login;
- store only token hash in DB;
- expiry and revocation server-side;
- mutations must have CSRF/origin protection.

Avoid JWT unless a concrete stateless integration requires it.

### Student attempt session
After index/passcode validation and attempt start/resume, issue a high-entropy opaque attempt-session token in HttpOnly cookie storage.

Store only a hash server-side. Enforce one active session by default. A replacement must revoke the old one and be audited.

## 10. HTTP conventions

Base path: `/api/v1`.

Use resource-oriented endpoints plus explicit action endpoints when the operation is a real command.

Examples:

```text
POST   /api/v1/student/session-discovery
POST   /api/v1/student/exam-sessions/:sessionId/start
GET    /api/v1/student/attempts/current
PUT    /api/v1/student/attempts/:attemptId/answers/:attemptQuestionId
POST   /api/v1/student/attempts/:attemptId/submit
POST   /api/v1/student/attempts/:attemptId/events
POST   /api/v1/student/attempts/:attemptId/heartbeat

GET    /api/v1/admin/questions
POST   /api/v1/admin/questions
POST   /api/v1/admin/questions/:questionId/publish
POST   /api/v1/admin/templates/:templateId/validate
POST   /api/v1/admin/exam-sessions/:sessionId/passcode/rotate
POST   /api/v1/admin/exam-sessions/:sessionId/results/publish
```

Avoid RPC naming for ordinary CRUD.

### Error envelope

Use one stable shape:

```json
{
  "error": {
    "code": "ATTEMPT_EXPIRED",
    "message": "This attempt has expired.",
    "requestId": "...",
    "details": null
  }
}
```

User-facing messages must not leak correct answers, password hashes, stack traces or database details.

## 11. Security baseline

- strict input validation on server;
- rate limits on index discovery, passcode and login endpoints;
- password/passcode slow hashing;
- secure cookies;
- CORS limited to configured origin when API is cross-origin;
- prefer same-origin reverse proxy in production;
- CSRF/origin protection;
- content security policy appropriate for SPA;
- no secret or answer-key logging;
- no correct answers in student API payloads;
- no trust in client timer/state;
- audit all sensitive admin operations;
- escape/sanitize rich text if rich text is ever introduced;
- dependency audit during CI without blindly auto-fixing majors.

## 12. Testing strategy

### Unit tests
Domain rules and pure application logic:
- template selection validation;
- attempt transitions;
- scoring;
- StudentIndex normalization;
- release policy;
- anti-cheat severity summarization.

### Integration tests
Real PostgreSQL (test container or dedicated DB):
- repositories;
- migrations;
- start attempt transactional behavior;
- duplicate attempts;
- answer revisions;
- expiry/submission race;
- grading persistence.

### API tests
Fastify injection:
- validation;
- auth/session cookies;
- no grading-key leakage;
- rate-limit behavior where practical.

### Frontend tests
Vitest + Testing Library for complex behavior only. Do not snapshot every component.

### E2E
Playwright critical paths:
1. admin creates/schedules exam;
2. student starts and completes choice-only attempt;
3. autosave survives refresh;
4. expiry auto-submits;
5. text answer enters review queue;
6. assistant grades and publishes result.

## 13. Architectural enforcement

CI must run:
- formatting check;
- ESLint;
- TypeScript strict typecheck;
- unit/integration tests;
- production builds;
- key Playwright smoke tests.

ESLint/import rules should enforce frontend layer boundaries and prevent backend domain imports from infrastructure frameworks.

Add lightweight architecture tests if ESLint is insufficient.

## 14. Coding conventions

- TypeScript strict mode everywhere.
- No `any` without an explicit documented boundary.
- Prefer named exports except framework-required defaults.
- No wildcard barrel files over large directory trees.
- Avoid circular dependency hiding through barrels.
- Use descriptive domain names, not `data`, `item`, `manager`, `helper` when a precise term exists.
- Functions should return early instead of deep nesting where appropriate.
- Comments explain why/invariants, not obvious syntax.
- Do not prematurely generalize two superficially similar business operations.

## 15. ADRs

Implementation agent must create at minimum:
- `001-monorepo-and-runtime.md`
- `002-frontend-feature-architecture.md`
- `003-backend-clean-architecture.md`
- `004-attempt-snapshot.md`
- `005-server-authoritative-timing.md`
- `006-student-access-and-session-security.md`
- `007-anti-cheat-event-model.md`
- `008-ai-assisted-grading.md`

If implementation materially deviates from this document, add/update an ADR instead of silently changing the architecture.
