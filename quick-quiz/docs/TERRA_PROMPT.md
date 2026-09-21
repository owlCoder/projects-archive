# Terra 5.6 Medium — implementation brief

You are the implementation workhorse for `owlCoder/quick-quiz`.

The product and architecture have already been decided. Your job is to implement the full MVP faithfully, run it locally, test it thoroughly and push the finished work directly to `main` **only after all quality gates pass**.

Do not redesign the product into a generic quiz app. Do not replace the architecture with your preferred starter. Read every document in `/docs` before writing code.

---

## 0. Non-negotiable context

- Repository: `owlCoder/quick-quiz`.
- Work directly against `main`, but do development locally first. Do not push broken intermediate work.
- `owlCoder/predmeti-ftn` is a **read-only knowledge source only**. Never modify it. Do not add it as a runtime dependency or git submodule.
- UI must follow `docs/DESIGN_SYSTEM.md` and look intentionally custom/premium, not AI-generated or a shadcn dashboard.
- Architecture must follow `docs/ARCHITECTURE.md`.
- Product behavior must follow `docs/PRODUCT_SPEC.md`.
- Persistence semantics must follow `docs/DATA_MODEL.md`.
- If you must materially deviate, write an ADR explaining why before implementing the deviation.

---

## 1. Dependency policy

Use the newest **stable** package releases available at implementation time.

Before installing dependencies, query the registry (`pnpm view <package> version`, dist-tags/versions when needed). Do not blindly use prereleases.

Forbidden unless explicitly justified in an ADR:
- alpha;
- beta;
- rc;
- canary;
- experimental;
- next tags that resolve to prereleases.

Known stable baseline around 2026-09-21 (re-check; this is guidance, not permission to skip checking):
- Node.js `24.21.x` LTS (use LTS, not Node 26 Current);
- pnpm `12.5.1`;
- React `19.3.0`;
- TypeScript `7.0.2`;
- Vite `8.3.0`;
- `@vitejs/plugin-react` `6.1.1`;
- `@tanstack/react-router` around `1.170.x`;
- `@tanstack/react-query` `5.103.x`;
- React Hook Form `7.88.x`;
- Zod `4.6.x`;
- Tailwind CSS `4.3.x`;
- Fastify `5.12.x`;
- `@fastify/cors` `11.3.x`;
- Playwright `1.63.x`;
- Prisma **7.10.x stable**. Important: Prisma 8 may currently be an RC even if an npm tag is confusing. Do not use Prisma 8 RC.

Check stable versions for every other dependency you add: ESLint, Vitest, Testing Library, Radix, Lucide, argon2, cookie/security plugins, queue library, etc.

Pin normal package ranges sensibly and commit `pnpm-lock.yaml`.

Do not add dependencies for trivial helpers.

---

## 2. Runtime and workspace

Use:
- Node 24 LTS;
- pnpm workspace;
- TypeScript strict everywhere;
- ESM;
- PostgreSQL.

Target:

```text
apps/
  web/
  api/
  worker/
packages/
  ui/
  contracts/
  config/
  testing/
docs/
docker/
```

Create complete package manifests and scripts.

Root commands must work:

```bash
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm check
```

`pnpm check` must be a meaningful release gate.

---

## 3. Frontend stack

Use:
- React;
- Vite;
- TanStack Router;
- TanStack Query;
- React Hook Form;
- Zod contracts;
- Tailwind CSS 4 for utility/layout authoring;
- custom semantic CSS tokens from `packages/ui`;
- Radix primitives internally where useful for accessible dialog/dropdown/tooltip behavior;
- Lucide or equivalent consistent stable line icons;
- no shadcn generator and no shadcn visual language.

Do not introduce Redux/Zustand unless a real unmet state-management need remains after Query/forms/router/local state.

Use bundled/local font package(s), preferably Inter Variable or an equivalent neutral high-quality sans. No external Google Fonts dependency.

---

## 4. Backend stack

Use:
- Fastify;
- PostgreSQL;
- Prisma 7 stable;
- Zod/shared contracts;
- Argon2id for admin passwords and exam passcodes;
- secure opaque database-backed sessions;
- PostgreSQL-backed durable job mechanism for attempt expiry. Prefer a mature stable library (e.g. pg-boss-like approach) after checking current compatibility. If you choose another approach, preserve durability/idempotency and document it.

Do **not** use JWT for normal admin/student sessions unless there is an actual requirement that cannot be met with opaque sessions.

---

## 5. Exact frontend layer rules

Implement:

```text
apps/web/src/
  app/
  pages/
  widgets/
  features/
  entities/
  shared/
```

Allowed dependency direction:

```text
shared <- entities <- features <- widgets <- pages <- app
```

Enforce with ESLint/import boundaries or architecture tests.

Cross-feature imports must go through feature public APIs (`index.ts`), never another feature's internal path.

Pages are composition roots. A route page must not contain fetching + complex form + 3 major components + timer logic in one file.

One file = one primary responsibility.

Do not create generic dumping grounds such as:
- `utils.ts` with unrelated helpers;
- `types.ts` with the entire application;
- `services.ts` with many features;
- `components.tsx` with multiple major UI components.

---

## 6. Exact backend module rules

Create meaningful modules:

```text
auth
subjects
students
question-bank
exam-templates
exam-sessions
attempts
grading
anti-cheat
results
audit
exports
```

Within business-heavy modules use:

```text
domain/
application/
infrastructure/
http/
```

Dependency direction:

```text
domain <- application <- infrastructure
                   <- http
```

Domain cannot import Fastify, Prisma, HTTP, cookies or queue library.

Avoid mega services. Implement explicit use cases/handlers for major operations.

Do not split trivial CRUD into nine ceremonial classes just to imitate Clean Architecture. The boundary must earn its abstraction.

---

## 7. Design system implementation

Create `packages/ui` with semantic tokens and custom components.

At minimum implement polished versions of:
- Button;
- IconButton;
- TextField;
- TextArea;
- Checkbox;
- Radio/RadioGroup;
- Select/Dropdown;
- Dialog;
- Tooltip;
- Tabs;
- StatusBadge;
- SearchField;
- FilterBar;
- EmptyState;
- PageHeader;
- DataTable primitives;
- SegmentedControl where useful;
- CommandMenu;
- Toast only for meaningful one-shot events, not autosave.

Use the exact visual philosophy/tokens from `DESIGN_SYSTEM.md`.

Important visual QA:
- no gradients;
- no glassmorphism;
- no oversized rounded cards;
- no excessive shadows;
- no generic four-KPI-card dashboard;
- no emojis as nav icons;
- no sparkles/AI decoration;
- coherent light and dark modes;
- strong alignment/typography;
- calm student exam workspace.

Use semantic theme variables. Do not scatter literal `bg-white text-black` styling across product code.

---

## 8. Route map

Implement approximately this route map. Minor path naming changes are acceptable if cleaner, but preserve product flow.

### Student

```text
/
/student/sessions
/student/sessions/$sessionId/access
/student/sessions/$sessionId/preflight
/student/attempts/$attemptId
/student/attempts/$attemptId/submitted
/student/results/$attemptId
```

### Admin

```text
/admin/login
/admin/today
/admin/subjects
/admin/subjects/$subjectId
/admin/students
/admin/questions
/admin/questions/new
/admin/questions/$questionId
/admin/templates
/admin/templates/new
/admin/templates/$templateId
/admin/sessions
/admin/sessions/new
/admin/sessions/$sessionId
/admin/sessions/$sessionId/live
/admin/review
/admin/review/$gradingItemId
/admin/results
/admin/audit
```

Protect admin routes via server-backed admin session.

Student routes use attempt-session access, not admin auth.

---

## 9. Admin authentication

Implement:
- email/password login;
- Argon2id password hashing;
- opaque random session token;
- only token hash in DB;
- HttpOnly cookie;
- Secure in production;
- SameSite Lax;
- expiry/revocation;
- CSRF/origin protection for mutations;
- rate limiting;
- audit login/logout/revocation.

No secrets in repository.

Provide `.env.example`.

Provide a documented development admin seed flow. Fake credentials may be generated from environment variables; do not commit a real password.

---

## 10. Subjects and roster

Implement CMS:
- subject list/create/edit/archive/activate;
- students list/search;
- enrollment by subject;
- CSV roster import;
- import preview before commit;
- normalization of index numbers;
- duplicate handling;
- fake sample roster seed.

CSV import should return row-level errors without partially corrupting data. Either validate entire import before transaction or provide explicit accepted/rejected report.

Student discovery by index must be rate-limited and must not reveal full personal data to arbitrary probes.

---

## 11. Question bank

Implement full CMS for:
- draft question creation;
- editing;
- revision history;
- publish;
- archive;
- filters/search;
- tags/topics;
- difficulty;
- question types;
- preview as student.

Types:
- single choice;
- multiple choice;
- short text;
- long text.

Rules:
- choice question cannot publish without valid answer key;
- single choice exactly one correct;
- multiple choice at least one correct and at least one incorrect option;
- text question cannot publish without a grading rubric;
- published question edits produce a new revision.

Question editor UI must follow `DESIGN_SYSTEM.md`.

---

## 12. Exam template builder

Implement reusable template/version system.

Rule builder supports at minimum:
- topic;
- allowed question types;
- difficulty range;
- include/exclude tags;
- count;
- points per selected question.

Features:
- ordered rules;
- live question-count/point total;
- candidate-pool count per rule;
- overlap warnings;
- full feasibility validation for unique selection;
- publish immutable version;
- preview at least 3 randomized variants without creating attempts.

Default OIB demo template: 10 questions / 20 points.

Template selection must never select the same source question twice in one attempt.

---

## 13. Exam session scheduling

Implement:
- select published template version;
- session title;
- opens/closes timestamps;
- attempt duration;
- max attempts default 1;
- roster scope;
- passcode enabled/disabled;
- generate passcode;
- store only hash;
- show generated passcode once with copy action;
- rotate passcode;
- result release policy;
- anti-cheat policy;
- optional allowed IP/CIDR policy if practical and well tested;
- preview student preflight;
- schedule/open/close/archive.

Default expiration formula:

```text
expiresAt = min(startedAt + adjustedDuration, session.closesAt)
```

unless an explicitly stored policy changes it.

---

## 14. Student discovery/access

Flow:

1. Student enters index.
2. API normalizes and finds eligible active/relevant exam sessions based on enrollments/session roster.
3. Return minimal session metadata only. Do not reveal student name.
4. Student selects session.
5. If protected, enters passcode.
6. Server rate-limits attempts and validates session window/eligibility.
7. Preflight screen shows duration/question count/rules/anti-cheat disclosure.
8. Start command creates or resumes the allowed attempt.

Passcode is low-entropy by nature, therefore:
- use slow hash;
- rate limit by IP/index/session combination;
- audit excessive failures;
- never log plaintext.

---

## 15. Attempt generation

Implement transactionally.

At start:
- lock/guard against duplicate concurrent starts;
- create cryptographic random seed;
- select published revisions according to template version;
- satisfy rule counts uniquely;
- assign rule `pointsEach`;
- shuffle questions if configured;
- shuffle options if configured;
- create immutable `AttemptQuestion` snapshots;
- store presentation snapshot separate from grading snapshot;
- create attempt session token;
- set authoritative `startedAt` and `expiresAt`;
- enqueue durable finalization job for `expiresAt`;
- return only safe presentation data.

Never send correct answer IDs/rubrics/keys in student payloads.

Add tests specifically proving no key leakage.

---

## 16. Exam workspace UX

Implement the focused layout from `DESIGN_SYSTEM.md`.

Desktop:
- slim top bar;
- product/exam identity;
- quiet autosave state;
- server-synced countdown;
- question navigator rail;
- one question at a time;
- predictable previous/next;
- clear answered/unanswered/current states;
- confirm submission.

Mobile:
- navigator becomes compact horizontal/drawer UI;
- timer/save status stays visible;
- no overflow bugs;
- choice targets remain touch friendly.

Choice controls use true radio/checkbox semantics.

Text answers use accessible textarea.

Optional: student can mark a question for personal review, but this must not interfere with grading.

---

## 17. Autosave

Implement local + server recovery.

Client:
- local draft save immediately;
- server debounce roughly 800ms;
- immediate save on navigation;
- visibility change flush attempt;
- local queue while offline;
- retry on reconnect;
- localStorage namespace scoped by attempt and question;
- clear local drafts after confirmed final submission when safe.

Server:
- idempotent save endpoint;
- monotonic `clientRevision` per answer;
- authoritative `serverRevision` and `savedAt` response;
- reject writes after expiry/submission;
- reject writes from revoked attempt session.

UI status:
- Saving…
- Saved
- Offline
- Syncing…

No autosave toasts.

Write tests for refresh recovery and out-of-order save requests.

---

## 18. Server-authoritative timer and auto-submit

Client local clock cannot extend test.

Every relevant API response should make it possible to establish server-time offset.

Server always checks `expiresAt` before answer writes/submission.

Worker:
- durable scheduled finalization at expiry;
- idempotent;
- handles retry;
- does not double-grade on duplicate job.

API defense in depth:
- if an in-progress attempt is already expired when touched, atomically finalize before doing anything else.

Race test:
- manual submit at same time as expiry job produces one valid final state, no duplicate grading.

---

## 19. Attempt session / one-device behavior

Issue high-entropy opaque token in HttpOnly cookie after successful start/resume.

Store only hash.

Default one active session per attempt.

If a different browser/device requests resume while another active session exists:
- do not silently allow concurrent sessions;
- return a clear controlled state;
- provide admin ability to replace/revoke session;
- replacement is audited and creates anti-cheat event.

Do not use invasive fingerprinting. A generated local device identifier + user-agent family and optional network signal is enough for operational detection.

---

## 20. Anti-cheat monitoring

Implement configurable client monitoring:
- fullscreen enter/exit;
- visibility hidden/visible;
- window blur/focus;
- copy;
- paste;
- context menu;
- print shortcut/event where feasible;
- heartbeat;
- reconnect;
- session replacement;
- coarse user-agent/device family change;
- optional network change from server-observed request source.

Do not implement fake DevTools detection.

Do not attempt webcam/microphone proctoring.

Do not automatically deduct points from events.

CMS live/review screen displays event timeline and summarized flag count.

Deduplicate/rate-limit noisy browser events so event tables cannot be flooded trivially.

---

## 21. Submission and grading

Manual submit:
- show answered count;
- warn on unanswered;
- command is idempotent;
- freeze answer writes;
- auto-grade choice questions transactionally;
- mark text questions `NEEDS_REVIEW`;
- compute provisional/effective score appropriately.

Auto-submit follows the same grading path.

Use `GradingDecision` append-only records rather than overwriting history.

Choice grading must come from server-only grading snapshot.

---

## 22. Review and AI-assisted export/import

Implement review queue for text questions.

Review surface shows:
- question;
- rubric;
- max points;
- student answer;
- existing AI suggestion when present;
- score input;
- reason/feedback;
- save + next.

Export selected/ungraded text items as JSONL with stable IDs and rubric.

Implement import of AI suggestions from JSON/JSONL.

Validate:
- IDs exist and match item;
- score is within bounds;
- duplicates handled;
- malformed rows reported.

AI import creates suggestions only. It must never directly finalize grades.

Assistant can accept/override. Final decisions are audited.

---

## 23. Results

Implement admin results table:
- index;
- session;
- started/submitted times;
- auto score;
- review score;
- final score;
- grading status;
- flag count.

Exports:
- CSV;
- XLSX if a stable lightweight library is available;
- JSON.

Release policy:
- hidden by default;
- assistant explicitly publishes;
- score-only/full-review behavior;
- never leak correct answers while session is live unless an explicit dangerous policy exists (prefer not to implement that policy in MVP).

Student result screen follows release policy.

---

## 24. Audit

Implement an audit viewer in CMS and append-only server log for sensitive operations.

Never include:
- plaintext passcodes;
- password hashes;
- full session tokens;
- correct answer key content unless absolutely necessary (prefer references);
- raw student text answers in generic application logs.

---

## 25. Seed/demo content

Create realistic development seed:
- OIB subject;
- optionally ERS/ODP as empty subjects for UI realism;
- 24–32 fake students;
- OIB enrollments;
- >=32 OIB questions across the eight known OIB topic areas;
- mixture of single choice, multiple choice, short text, long text;
- meaningful rubrics;
- one published 10-question / 20-point template;
- one demo scheduled/open session.

You may read `predmeti-ftn` as source material if locally/internet accessible, but **never modify it** and do not couple Quick Quiz to it.

No real student data in seed.

---

## 26. API contract expectations

Base: `/api/v1`.

Use shared Zod contracts.

Stable error envelope:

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

Implement request IDs.

Representative endpoints:

```text
POST /api/v1/auth/login
POST /api/v1/auth/logout
GET  /api/v1/auth/me

POST /api/v1/student/session-discovery
POST /api/v1/student/exam-sessions/:sessionId/verify-access
POST /api/v1/student/exam-sessions/:sessionId/start
GET  /api/v1/student/attempts/:attemptId
PUT  /api/v1/student/attempts/:attemptId/answers/:attemptQuestionId
POST /api/v1/student/attempts/:attemptId/events
POST /api/v1/student/attempts/:attemptId/heartbeat
POST /api/v1/student/attempts/:attemptId/submit
GET  /api/v1/student/results/:attemptId

GET/POST/PATCH admin subject/student/question/template/session resources as appropriate
POST /api/v1/admin/questions/:id/publish
POST /api/v1/admin/templates/:id/validate
POST /api/v1/admin/templates/:id/publish
POST /api/v1/admin/sessions/:id/passcode/rotate
GET  /api/v1/admin/sessions/:id/live
POST /api/v1/admin/grading/export-ai
POST /api/v1/admin/grading/import-ai
POST /api/v1/admin/grading/:itemId/finalize
POST /api/v1/admin/sessions/:id/results/publish
```

Use REST where natural; explicit command endpoints are correct for real business actions.

---

## 27. Database and migrations

Implement Prisma schema matching `DATA_MODEL.md` semantics.

Requirements:
- migrations committed;
- seed script;
- indexes and unique constraints;
- relevant DB check constraints via migrations if Prisma schema cannot express them cleanly;
- transactional critical flows;
- no production reliance on `prisma db push`.

Use JSONB for immutable attempt presentation/grading snapshots where appropriate.

Do not use one giant JSON document as the whole database.

---

## 28. Docker/local development

Provide simple local start path.

At minimum:
- `docker-compose.yml` with PostgreSQL;
- optional queue requirements if not purely PostgreSQL;
- `.env.example`;
- migration/seed commands;
- README setup instructions.

Preferred developer experience:

```bash
corepack enable
pnpm install
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
pnpm dev
```

If you create different commands, document them clearly.

Vite dev server should proxy `/api` to Fastify so the browser can behave same-origin in development where possible.

Production architecture should support serving web and API behind one origin/reverse proxy.

---

## 29. CI

Create GitHub Actions CI for pushes to main and pull requests (even if current workflow works directly on main).

Use Node 24 LTS and pnpm pinned by packageManager/Corepack.

CI should run:
- frozen install;
- formatting check if formatter used;
- lint;
- typecheck;
- tests;
- DB migration/integration tests with PostgreSQL service;
- builds;
- Playwright critical smoke flow where stable enough for CI.

Do not hide failing tests with `continue-on-error`.

---

## 30. Testing requirements

### Domain/unit
Must cover:
- StudentIndex normalization;
- question publication validation;
- template rule validation;
- unique random selection;
- scoring single/multiple choice;
- attempt expiry/status transitions;
- result-release policy.

### Integration
Must cover:
- repositories against PostgreSQL;
- start-attempt transaction;
- duplicate concurrent start;
- answer revision/idempotency;
- passcode validation/rate-limited path where feasible;
- manual submit/expiry race;
- durable finalization;
- grading decisions.

### API
Must assert:
- student attempt payload never contains grading snapshot/correct IDs/rubric;
- admin auth required;
- submitted/expired attempt rejects writes;
- session window and eligibility enforced.

### Frontend
Test complex UI state, not trivial markup.

### Playwright
At minimum:
1. admin login;
2. create/edit a question or use seeded bank;
3. schedule/use demo session;
4. student index + passcode start;
5. answer questions;
6. verify autosave after reload;
7. submit;
8. verify choice auto-grade;
9. grade one text answer as admin;
10. publish result and view according to policy.

Add an expiry/auto-submit test with short test duration using test-only fixture/config, not by sleeping many minutes.

---

## 31. Accessibility

Core student and admin flows target WCAG 2.2 AA behavior.

Requirements:
- keyboard navigation;
- focus-visible;
- semantic labels;
- radio/checkbox semantics;
- dialogs trap/restore focus;
- error messages linked to fields;
- no color-only state;
- timer screen-reader announcements only at sensible milestones, not every second;
- reduced-motion support.

Run an automated accessibility smoke check if practical, but do not claim it replaces manual QA.

---

## 32. Responsive and visual QA

Manually inspect/render at:
- 1440;
- 1280;
- 1024;
- 768;
- 390 px widths.

Check both light and dark modes.

Specifically inspect:
- Today;
- Question bank;
- Question editor;
- Template builder;
- Session editor;
- Live monitor;
- Review;
- student index entry;
- preflight;
- exam workspace with long question text;
- exam workspace with long choice text;
- text-answer question;
- offline/save states;
- submit dialog;
- results.

Fix awkward whitespace/alignment. Do not stop because screenshots are "good enough" if they still look like a starter template.

---

## 33. Performance expectations

Do not micro-optimize prematurely, but preserve exam reliability.

- route-level code splitting where natural;
- Query cache configured intentionally;
- no polling entire large tables every second;
- live monitor can use modest polling initially (e.g. 5–10s) or SSE if cleanly implemented;
- heartbeat endpoint lightweight;
- autosave payload small;
- DB indexes for live/session queries;
- avoid N+1 in question/result tables.

SSE is optional for MVP; reliability > novelty.

---

## 34. Security review checklist before push

Verify:
- admin password Argon2id;
- session/passcode tokens never logged;
- passcode only hash stored;
- student grading keys never serialized;
- rate limiting enabled on sensitive endpoints;
- secure cookie settings correct by environment;
- CSRF/origin protections present;
- CORS not wildcard in production;
- server controls timing;
- DB constraints prevent duplicate attempts;
- answer writes blocked after finalization;
- imports validate filenames/content/size where applicable;
- CSV injection mitigated in exported spreadsheet-compatible data where needed;
- no real credentials in repository;
- dependency audit reviewed.

---

## 35. Documentation/ADR requirements

Create:

```text
docs/adr/001-monorepo-and-runtime.md
docs/adr/002-frontend-feature-architecture.md
docs/adr/003-backend-clean-architecture.md
docs/adr/004-attempt-snapshot.md
docs/adr/005-server-authoritative-timing.md
docs/adr/006-student-access-and-session-security.md
docs/adr/007-anti-cheat-event-model.md
docs/adr/008-ai-assisted-grading.md
```

Update README with:
- architecture summary;
- prerequisites;
- env setup;
- database start/migrate/seed;
- dev commands;
- tests;
- demo flow;
- deployment notes.

---

## 36. Implementation phases

Work continuously through all phases; do not stop after scaffolding.

### Phase A — foundation
- verify package versions;
- workspace/package manifests;
- TS/ESLint/format config;
- Vite web app;
- Fastify API;
- worker;
- contracts;
- UI tokens/primitives;
- PostgreSQL/Prisma;
- Docker;
- CI skeleton.

### Phase B — auth + base CMS
- admin auth;
- CMS shell;
- subjects;
- students/enrollments/CSV import;
- audit foundation.

### Phase C — question bank
- all question types;
- revisions/publish/archive;
- filters;
- editor/preview;
- realistic OIB seed.

### Phase D — templates + sessions
- template versioning/rules/validation/preview;
- scheduling;
- passcodes;
- roster policy;
- anti-cheat/release settings.

### Phase E — student exam
- index discovery;
- access/passcode;
- preflight;
- attempt generation;
- immutable snapshots;
- session cookie;
- exam workspace;
- local/server autosave;
- offline recovery;
- timer;
- durable expiry;
- anti-cheat events;
- submit.

### Phase F — grading/results
- auto-grade choices;
- text review queue;
- AI export/import suggestions;
- final grading;
- result release;
- CSV/XLSX/JSON exports.

### Phase G — polish/QA
- dark mode;
- responsive polish;
- accessibility;
- loading/empty/error states;
- tests;
- CI;
- docs;
- architectural cleanup.

Do not leave phases unfinished while claiming MVP complete.

---

## 37. Quality constraints during implementation

Continuously refactor when:
- React file exceeds ~250–300 lines due to multiple responsibilities;
- backend service/handler accumulates unrelated operations;
- module imports internal files from another module/feature;
- same business rule appears in multiple HTTP handlers;
- Prisma-specific logic leaks into domain/application;
- UI components hardcode theme colors;
- shared folder starts accumulating domain-specific helpers.

Line count is a smell, not an absolute rule: a long declarative schema may be fine; a 500-line page with five concerns is not.

Do not create abstractions solely to satisfy a pattern.

---

## 38. Definition of done

You are not done until all of the following are true:

### Functional
- complete admin-to-student-to-grading-to-results MVP works;
- demo OIB flow works from fresh database seed;
- autosave/reload recovery demonstrated;
- server timer/auto-submit demonstrated;
- anti-cheat events visible;
- randomized unique attempt generation demonstrated;
- no correct answers leak to student API;
- text grading workflow works;
- result exports work.

### Technical
- `pnpm install --frozen-lockfile` succeeds from clean clone;
- migrations apply to empty PostgreSQL;
- seed succeeds;
- `pnpm lint` passes;
- `pnpm typecheck` passes;
- `pnpm test` passes;
- `pnpm build` passes;
- `pnpm test:e2e` passes for critical flow;
- no hidden `TODO` placeholders for required MVP behavior;
- no ignored failing tests;
- no committed `.env` secrets;
- architecture rules are enforced, not just documented.

### UI
- custom Academic Precision visual identity;
- light mode polished;
- dark mode intentional;
- responsive widths checked;
- no generic generated dashboard appearance;
- student exam screen is distraction-free and stable.

### Documentation
- README complete;
- ADRs complete;
- env example complete;
- package versions explained where special choices were made;
- seed/demo credentials workflow documented.

---

## 39. Final pre-push procedure

1. Start from a clean working tree state snapshot.
2. Run/install on Node 24 LTS + pinned pnpm.
3. Recreate database from scratch using migrations.
4. Seed.
5. Run full check suite.
6. Run Playwright.
7. Manually exercise the OIB demo flow.
8. Inspect key screens light/dark and major widths.
9. Review `git diff` for generated junk/secrets/architecture regressions.
10. Commit meaningful final work locally.
11. Push directly to `origin/main` only when green.

If a test/tool is flaky, fix the cause; do not disable the gate.

---

## 40. Final report expected from you

After push, provide the user with:
- final commit SHA;
- concise architecture summary;
- exact dependency versions used;
- setup commands;
- dev admin seed/login procedure;
- demo student indexes/passcode procedure without committing production secrets;
- list of implemented features;
- all check/test commands and results;
- any intentional deviations/ADRs;
- known non-blocking follow-ups, if any.

Do not ask for approval after every phase. Make reasonable implementation decisions inside the fixed architecture, keep going, test thoroughly, and finish the complete MVP.
