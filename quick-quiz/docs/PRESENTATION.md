# Quick Quiz — presentation flow

Quick Quiz is an academic examination platform built around immutable attempt snapshots, revisioned question authoring, scheduled template versions, secure student access and assistant-controlled grading.

## Suggested 8-minute demonstration

1. **Student entry** — open `/`, enter a seeded student index, choose the active OIB sitting and enter the session passcode if enabled.
2. **Exam runtime** — start the attempt, answer a choice and a text question, show the server-authoritative timer, autosave state and question navigator.
3. **Question Bank** — open `/admin/questions`, show all four question types, revision state and student preview.
4. **Templates** — open `/admin/templates`, show rule-based selection instead of static test groups.
5. **Sessions** — open `/admin/sessions`, show scheduling, eligibility scope, one-time passcode and frozen candidate pool.
6. **Live monitor** — open a session monitor and show active/submitted status, heartbeat freshness and neutral browser signals.
7. **Grading** — show automatic grading for choice questions and assistant review for text questions. AI JSONL is suggestion-only; an assistant remains the final grader.
8. **Results and audit** — release a result, export CSV, then open `/admin/audit` to show traceability of sensitive operations.

## Architecture points worth explaining

- `Question` and immutable `QuestionRevision` are separate concepts.
- `ExamTemplate` and immutable `ExamTemplateVersion` are separate concepts.
- A scheduled session freezes eligible question revisions so the sitting cannot silently change later.
- An `AttemptQuestion` stores immutable presentation and grading snapshots at attempt start.
- Student APIs never return correct-answer keys or rubrics.
- Attempt cookies and result cookies use opaque random tokens; the database stores hashes.
- Text answers require human review. Imported AI suggestions cannot finalize grades automatically.
- Browser visibility/focus/copy/paste events are review signals only and never deduct points automatically.

## Local demo

```bash
cp .env.example .env
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
set -a; source .env; set +a
pnpm --filter @quick-quiz/api dev
pnpm --filter @quick-quiz/web dev
pnpm --filter @quick-quiz/worker dev
```

The deterministic local administrator credentials are configured through `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` in `.env`.
