# Product specification

## 1. Product goal

Quick Quiz is a small but production-grade examination platform for university courses. It is not a generic survey builder. The primary use case is a teaching assistant preparing and running short theory tests with randomized variants, automatic grading where possible, text-answer review where needed, autosave, server-side timing and auditable anti-cheat signals.

`predmeti-ftn` is a read-only knowledge source for course material. Quick Quiz must never modify it and must not depend on it at runtime. Content may be manually imported or seeded from it during development, but Quick Quiz remains a separate product and repository.

## 2. Personas

### Assistant / administrator

Can:
- manage subjects;
- import and manage student rosters;
- create, edit, publish and archive questions;
- create exam templates from question-selection rules;
- schedule concrete exam sessions;
- generate/rotate a session passcode;
- monitor an active exam in real time;
- review anti-cheat events;
- grade text answers manually;
- export text answers for AI-assisted grading and import suggestions;
- approve/reject AI suggestions;
- publish results;
- export results to CSV/XLSX/JSON;
- invalidate or reopen an attempt with an audit reason.

### Student

Does not need a normal user account in v1.

Student flow:
1. Enter index number.
2. See only currently relevant sessions for subjects in which that index is enrolled. Do not reveal student name at this stage.
3. Choose a session.
4. If protected, enter the session passcode announced by the assistant.
5. Read preflight rules and start the attempt.
6. Answer questions with autosave and visible save status.
7. Submit manually or get auto-submitted at expiry.
8. See only the result information allowed by the session release policy.

The index number is an identifier, not a password. Security comes from enrollment checks, session timing, the session passcode, rate limiting, single active attempt/session rules and in-person supervision when applicable.

## 3. Core concepts

### Subject
A course, e.g. OIB — Osnove informacione bezbednosti.

### Student / enrollment
A student identity by normalized index number plus optional name metadata. Enrollment connects a student to a subject and optional teaching group.

### Question
Stable identity in the question bank. Published edits create a new revision instead of silently changing historical meaning.

Supported question types:
- `SINGLE_CHOICE`
- `MULTIPLE_CHOICE`
- `SHORT_TEXT`
- `LONG_TEXT`

Each revision contains:
- question text;
- optional helper text;
- topic/tags;
- difficulty 1–3;
- default point suggestion;
- options when applicable;
- grading key for choice questions;
- grading rubric for text questions;
- status and revision metadata.

### Exam template
Reusable definition of how a test is generated. It contains selection rules, not student attempts.

Example OIB template:
- 10 questions;
- 2 points each;
- 20 total points;
- 2 identity/RBAC;
- 1 authorization/data;
- 1 policies/visibility;
- 1 threat modeling;
- 1 MFA/sessions/secrets;
- 1 incidents/vulnerabilities;
- 1 ABAC/risk/access review;
- 1 correlation/control effectiveness;
- 1 random eligible question.

A selection rule contains filters and `count` + `pointsEach`. Publishing a template must validate that the bank contains enough unique published revisions to satisfy all rules without duplicates.

### Exam session
A concrete scheduled sitting of a template.

Contains:
- subject;
- template version;
- title;
- start and close timestamps;
- duration per attempt;
- passcode enabled/disabled;
- passcode hash;
- maximum attempts per student (default 1);
- access policy;
- result release policy;
- anti-cheat policy;
- optional allowed network/IP ranges;
- optional roster subset;
- status.

The session passcode is stored only as a slow password hash. The CMS shows the generated code once. If it is lost, rotate it; do not store plaintext just to reveal it later.

### Attempt
A student's concrete immutable generated test.

At attempt start, the server:
1. validates enrollment, session window, passcode and attempt limits;
2. generates a cryptographically strong random seed;
3. selects unique question revisions according to template rules;
4. randomizes question order;
5. randomizes options when configured;
6. writes presentation and grading snapshots;
7. sets `startedAt` and `expiresAt` on the server;
8. creates a single active attempt session token.

After this point later question-bank edits must not change the attempt.

## 4. Attempt snapshot rule

Historical attempts are immutable.

Each `AttemptQuestion` stores two logical snapshots:

### Presentation snapshot
Safe for the client:
- rendered question text;
- type;
- option IDs/text in generated order;
- max points;
- display metadata.

### Grading snapshot
Server-only:
- correct option IDs;
- scoring mode;
- rubric;
- expected concepts;
- source question/revision references.

Never expose the grading snapshot from student API serializers.

## 5. Question scoring

### Single choice
Exact selected option match. Default all-or-nothing.

### Multiple choice
Support:
- `ALL_OR_NOTHING` (default and recommended for v1);
- `PARTIAL_WITH_PENALTY` as an optional policy.

If partial scoring is implemented, use a documented formula that does not reward selecting every option. Never invent ad-hoc grading per endpoint.

### Text questions
Remain `NEEDS_REVIEW` after submission unless explicitly graded by an assistant.

The rubric is mandatory for a published text question and should describe observable criteria and point allocation.

## 6. Text grading and AI-assisted workflow

AI does not directly own the final grade in v1.

CMS action: `Export for AI review`.

Preferred export: JSONL. Each item contains:
- `gradingItemId`;
- `attemptId`;
- `attemptQuestionId`;
- `studentIndex`;
- `questionText`;
- `studentAnswer`;
- `rubric`;
- `maxPoints`.

Expected import suggestion shape:
- `gradingItemId`;
- `score`;
- `reason`;
- optional `confidence`.

Imported rows create `AI_SUGGESTION` grading decisions, never final grades. The assistant can accept/reject/edit individually or in bulk. Final grading creates an auditable `ASSISTANT_FINAL` decision.

## 7. Autosave and offline recovery

`localStorage` is a recovery layer, not the source of truth.

Client behavior:
- save local draft immediately on edit;
- debounce server save around 700–1000 ms;
- save immediately on question navigation and visibility loss;
- show a quiet status: `Saving…`, `Saved`, `Offline`;
- queue unsent saves while offline;
- replay the queue when online;
- restore local state after accidental refresh/crash.

Server behavior:
- answer updates are idempotent;
- each answer has a monotonic client revision or idempotency key;
- reject writes after attempt expiry/submission;
- return authoritative `savedAt` and revision.

Do not spam toast notifications for every autosave.

## 8. Server-authoritative timing

Browser time is display-only.

Server writes:
- `startedAt`;
- `expiresAt`.

All answer and submit endpoints evaluate current server time. The client derives a server clock offset from API responses and renders the countdown from `expiresAt`.

At expiry:
- no new answer writes are accepted;
- the attempt is finalized as `AUTO_SUBMITTED`;
- background finalization should exist, while API read/write paths must also lazily enforce expiry as defense in depth.

Changing local system time must not extend an attempt.

## 9. Resume and concurrency

Default: one attempt per student per session.

If a browser refreshes or reconnects, valid session credentials resume the same active attempt.

A single active `AttemptSession` token is allowed by default. A second device/session must not silently create another attempt. Either reject it or require explicit admin intervention. Reissuing a session must revoke the previous token and create an audit event.

## 10. Anti-cheat philosophy

A normal web app cannot prove that a student has no second phone/computer. Do not market impossible guarantees.

Anti-cheat is a combination of randomization, access controls, controlled exam UX and auditable signals.

Configurable signals:
- fullscreen entered/exited;
- document visibility hidden/visible;
- window blur/focus;
- copy attempt;
- paste attempt;
- context-menu attempt;
- print shortcut / print event where detectable;
- heartbeat gaps;
- active session token replacement;
- user-agent/device family change;
- optional IP/network change;
- submission after reconnect.

Do not implement unreliable "DevTools detection" tricks. Do not use invasive canvas/audio fingerprinting.

Anti-cheat events create review flags; they do not automatically deduct points. A single blur is not evidence of cheating.

The student must see a concise disclosure before starting that focus/visibility events are recorded during the exam.

## 11. Randomization

Randomization is the strongest practical anti-copy mechanism.

Per attempt:
- different eligible questions when the bank allows it;
- shuffled question order;
- shuffled choice options unless explicitly disabled;
- generated seed stored for audit/reproducibility.

Selection must be server-side. The client must never receive the full bank.

## 12. Session states

Recommended explicit states:
- `DRAFT`
- `SCHEDULED`
- `OPEN`
- `CLOSED`
- `ARCHIVED`

Opening/closing is derived from configured timestamps plus explicit enable/disable controls; the API should expose a computed status consistently.

## 13. Attempt states

- `IN_PROGRESS`
- `SUBMITTED`
- `AUTO_SUBMITTED`
- `GRADED`
- `INVALIDATED`

Submitted attempts are immutable except through explicit grading records. Reopening an attempt is an admin operation with reason, audit log and a new expiry policy.

## 14. Result release modes

Session-level policy:
- `HIDDEN`
- `SCORE_ONLY`
- `FULL_REVIEW`

`FULL_REVIEW` must never expose correct answers while the same session is still open unless the assistant explicitly opts into that dangerous behavior.

Default: keep results hidden until the session closes and assistant publishes them.

## 15. CMS information architecture

Primary navigation:
- Today
- Subjects
- Students
- Question bank
- Exam templates
- Sessions
- Review
- Results
- Audit

### Today
Not a generic metric-card dashboard. Show:
- today's/upcoming session timeline;
- active sessions with live progress;
- pending text-review count;
- recent operational events;
- quick actions.

### Question bank
Dense professional list/table with search, topic/type/status/difficulty filters, bulk archive/tag actions and a focused editor.

### Templates
Rule-builder UI with live validation:
- selected counts;
- points;
- eligible pool sizes;
- warnings for overlaps/insufficient pools;
- preview several generated variants without creating attempts.

### Sessions
Schedule template, set passcode/access/timing/anti-cheat/release policy, select roster/subset, preview student preflight.

### Live session monitor
Show:
- eligible student count;
- started/in-progress/submitted counts;
- heartbeat status;
- time remaining distribution;
- anti-cheat flags;
- no answer content by default during the live exam.

### Review
Queue text answers and flagged attempts. Keyboard-efficient grading is desirable.

### Results
Final scores, grading status, export, release controls.

## 16. Student information architecture

Pages/states:
1. index entry;
2. eligible session list;
3. passcode entry;
4. preflight/rules;
5. exam workspace;
6. submit confirmation;
7. submitted/auto-submitted receipt;
8. optional released result.

## 17. Privacy and logging

- Store only information needed to run and audit tests.
- Never put student answers, passcodes or correct-answer keys into application logs.
- Normalize index numbers consistently.
- Audit sensitive admin actions: passcode rotation, attempt reopen/invalidate, grade override, result publication.
- Use UTC in storage and convert only for display.

## 18. MVP definition

MVP is complete only when the full vertical flow works:

1. assistant signs in;
2. creates subject;
3. imports/creates students and enrollments;
4. creates published questions;
5. builds/publishes template rules;
6. schedules session and generates passcode;
7. student enters index, sees eligible session, enters passcode;
8. attempt is generated and snapshotted;
9. autosave works with local recovery;
10. server timer and auto-submit work;
11. anti-cheat events are recorded;
12. choice questions auto-grade;
13. text answers appear in review queue;
14. assistant grades/imports AI suggestions;
15. final score is produced;
16. results can be published/exported.

## 19. Explicit non-goals for v1

- remote proctoring by webcam/microphone;
- biometric identity;
- invasive browser/device fingerprinting;
- direct modification of `predmeti-ftn`;
- direct OpenAI API grading without human confirmation;
- LMS integration;
- multi-tenant SaaS billing;
- native mobile apps.
