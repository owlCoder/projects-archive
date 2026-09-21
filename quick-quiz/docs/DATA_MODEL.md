# Data model

This document defines the intended relational model and critical invariants. The implementation agent may tune naming for Prisma/PostgreSQL, but must preserve the semantics.

## 1. General rules

- PostgreSQL is the system of record.
- Use UUID primary keys unless a strong implementation reason exists otherwise.
- Store timestamps in UTC.
- Use explicit created/updated timestamps where useful.
- Use soft archive/status fields for business records that must remain referenced historically.
- Use hard delete only for ephemeral/session records where history is not required.
- Database constraints should enforce critical uniqueness and state assumptions.
- Student-facing responses must never serialize grading keys.

## 2. AdminUser

Fields:
- `id`
- `email` unique, normalized lowercase
- `displayName`
- `passwordHash`
- `role` (`ADMIN`, `ASSISTANT` initially)
- `isActive`
- `createdAt`
- `updatedAt`
- `lastLoginAt` nullable

No password reset email flow is required in first MVP; a secure admin reset CLI/seed workflow is acceptable initially if documented.

## 3. AdminSession

Fields:
- `id`
- `adminUserId`
- `tokenHash` unique
- `createdAt`
- `expiresAt`
- `lastSeenAt`
- `revokedAt` nullable
- optional `ipHash`/`userAgentSummary` for audit, not invasive fingerprinting

Store only token hash. Cookie contains opaque high-entropy token.

## 4. Subject

Fields:
- `id`
- `code` unique, e.g. `OIB`
- `name`
- `description` nullable
- `isActive`
- `createdAt`
- `updatedAt`

## 5. Student

Fields:
- `id`
- `indexCanonical` unique, e.g. normalized `SW-42/2024`
- `indexDisplay`
- `firstName` nullable
- `lastName` nullable
- `email` nullable
- `createdAt`
- `updatedAt`

`StudentIndex` normalization should accept common human forms but map to one canonical value. Never use raw user formatting for uniqueness.

## 6. Enrollment

Fields:
- `id`
- `subjectId`
- `studentId`
- `groupCode` nullable
- `isActive`
- `createdAt`

Constraint:
- unique `(subjectId, studentId)`.

Roster import updates or reactivates enrollments rather than creating duplicates.

## 7. Question

Stable identity across revisions.

Fields:
- `id`
- `subjectId`
- `status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`)
- `currentRevisionId` nullable until first revision exists/publishes
- `createdByAdminId`
- `createdAt`
- `updatedAt`
- `archivedAt` nullable

A published question's historical revision is never silently mutated.

## 8. QuestionRevision

Fields:
- `id`
- `questionId`
- `revisionNumber`
- `type` (`SINGLE_CHOICE`, `MULTIPLE_CHOICE`, `SHORT_TEXT`, `LONG_TEXT`)
- `prompt`
- `helperText` nullable
- `topic`
- `difficulty` integer 1..3
- `defaultPoints` decimal/integer based on chosen score precision
- `optionsJson` nullable for text questions
- `gradingKeyJson` nullable for text questions, required for choice questions
- `rubricJson` nullable for choice, required for published text questions
- `tagsJson` or normalized tags relation; choose based on actual query needs
- `createdByAdminId`
- `createdAt`
- `publishedAt` nullable

Constraint:
- unique `(questionId, revisionNumber)`.

For choice options each option snapshot must have a stable opaque option ID separate from visual order.

Recommended option shape:

```json
{
  "id": "uuid-or-stable-token",
  "text": "Option text"
}
```

Recommended grading-key shape:

```json
{
  "correctOptionIds": ["..."],
  "scoringMode": "ALL_OR_NOTHING"
}
```

## 9. ExamTemplate

Fields:
- `id`
- `subjectId`
- `name`
- `description` nullable
- `status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`)
- `currentVersionId`
- `createdByAdminId`
- `createdAt`
- `updatedAt`

## 10. ExamTemplateVersion

Immutable published definition.

Fields:
- `id`
- `examTemplateId`
- `versionNumber`
- `questionCount`
- `maxScore`
- `shuffleQuestions`
- `shuffleOptions`
- `createdAt`
- `publishedAt` nullable

Constraint:
- unique `(examTemplateId, versionNumber)`.

## 11. ExamTemplateRule

Fields:
- `id`
- `templateVersionId`
- `orderIndex`
- `count`
- `pointsEach`
- `topicFilter` nullable
- `questionTypesJson` nullable
- `difficultyMin` nullable
- `difficultyMax` nullable
- `requiredTagsJson` nullable
- `excludedTagsJson` nullable

The rule builder may evolve, but published rules must be immutable through the version.

Template validation must calculate overlapping candidate pools and prove there is a feasible unique selection, not merely that each rule individually has enough candidates.

## 12. ExamSession

Fields:
- `id`
- `subjectId`
- `templateVersionId`
- `title`
- `status` (`DRAFT`, `SCHEDULED`, `OPEN`, `CLOSED`, `ARCHIVED`) or stored lifecycle control plus computed time status
- `opensAt`
- `closesAt`
- `attemptDurationSeconds`
- `maxAttemptsPerStudent` default 1
- `passcodeEnabled`
- `passcodeHash` nullable
- `passcodeVersion` integer for rotation/audit
- `rosterMode` (`ALL_ACTIVE_ENROLLMENTS`, `SELECTED_STUDENTS`, `GROUPS`)
- `resultReleaseMode` (`HIDDEN`, `SCORE_ONLY`, `FULL_REVIEW`)
- `resultsPublishedAt` nullable
- `antiCheatPolicyJson`
- `networkPolicyJson` nullable
- `createdByAdminId`
- `createdAt`
- `updatedAt`

Constraints:
- `closesAt > opensAt`;
- positive duration;
- template and subject must match.

If `attemptDuration` would extend beyond `closesAt`, define policy explicitly. Recommended default: attempt expires at `min(startedAt + duration, closesAt)`.

## 13. ExamSessionStudent

Needed when roster mode selects a subset or stores session-specific eligibility.

Fields:
- `id`
- `examSessionId`
- `studentId`
- `isEligible`
- optional accommodation fields such as `extraTimeSeconds`
- `createdAt`

Constraint:
- unique `(examSessionId, studentId)`.

Do not implement accommodations superficially if not used, but reserve a clean extension path.

## 14. Attempt

Fields:
- `id`
- `examSessionId`
- `studentId`
- `attemptNumber`
- `status` (`IN_PROGRESS`, `SUBMITTED`, `AUTO_SUBMITTED`, `GRADED`, `INVALIDATED`)
- `randomSeed`
- `startedAt`
- `expiresAt`
- `submittedAt` nullable
- `submissionReason` nullable (`MANUAL`, `EXPIRED`, `ADMIN`)
- `autoScore` nullable
- `manualScore` nullable
- `finalScore` nullable
- `gradingStatus` (`NOT_READY`, `AUTO_GRADED`, `NEEDS_REVIEW`, `GRADED`)
- `invalidatedAt` nullable
- `invalidatedReason` nullable
- `createdAt`
- `updatedAt`

Constraints:
- unique `(examSessionId, studentId, attemptNumber)`;
- `expiresAt > startedAt`.

Indexes:
- `(examSessionId, status)`;
- `(studentId, createdAt)`.

## 15. AttemptQuestion

This is the immutable generated question instance.

Fields:
- `id`
- `attemptId`
- `orderIndex`
- `sourceQuestionId`
- `sourceRevisionId`
- `maxPoints`
- `presentationSnapshotJson`
- `gradingSnapshotJson`
- `createdAt`

Constraint:
- unique `(attemptId, orderIndex)`;
- unique `(attemptId, sourceQuestionId)` to prevent duplicate question identity unless a future explicit feature permits it.

Never return `gradingSnapshotJson` through student serializers.

## 16. Answer

One current answer row per attempt question.

Fields:
- `id`
- `attemptQuestionId` unique
- `attemptId` redundant FK if it improves critical query/constraint patterns; otherwise derive
- `answerJson`
- `clientRevision`
- `serverRevision`
- `firstAnsweredAt` nullable
- `lastSavedAt`
- `createdAt`
- `updatedAt`

Choice answer shapes should store option IDs, not text.

Examples:

```json
{ "selectedOptionId": "..." }
```

```json
{ "selectedOptionIds": ["...", "..."] }
```

Text:

```json
{ "text": "..." }
```

Save semantics:
- request includes monotonic `clientRevision`;
- duplicate/equal older revision is idempotently ignored or returns current state;
- accepted write increments/sets `serverRevision`;
- never accept after final submission/expiry.

## 17. AttemptSession

Student browser access token.

Fields:
- `id`
- `attemptId`
- `tokenHash` unique
- `createdAt`
- `expiresAt`
- `lastHeartbeatAt`
- `revokedAt` nullable
- `userAgentSummary` nullable
- optional `ipHash` nullable

Default invariant: at most one non-revoked active session per attempt. Enforce transactionally.

## 18. AntiCheatEvent

Fields:
- `id`
- `attemptId`
- `attemptSessionId` nullable
- `type`
- `occurredAtClient` nullable/untrusted
- `receivedAtServer`
- `durationMs` nullable
- `metadataJson` carefully allowlisted
- `severity` derived/stored (`INFO`, `NOTICE`, `REVIEW`)

Allowed initial event types:
- `FULLSCREEN_ENTER`
- `FULLSCREEN_EXIT`
- `VISIBILITY_HIDDEN`
- `VISIBILITY_VISIBLE`
- `WINDOW_BLUR`
- `WINDOW_FOCUS`
- `COPY_ATTEMPT`
- `PASTE_ATTEMPT`
- `CONTEXT_MENU_ATTEMPT`
- `PRINT_ATTEMPT`
- `HEARTBEAT_GAP`
- `SESSION_REPLACED`
- `DEVICE_CHANGED`
- `NETWORK_CHANGED`
- `RECONNECTED`

The server must validate event type/metadata and rate-limit event floods.

## 19. GradingDecision

Append-only grading history.

Fields:
- `id`
- `attemptQuestionId`
- `type` (`AUTO`, `AI_SUGGESTION`, `ASSISTANT_FINAL`, `ASSISTANT_OVERRIDE`)
- `score`
- `maxScoreSnapshot`
- `reason` nullable
- `confidence` nullable
- `createdByAdminId` nullable
- `createdAt`
- `supersedesDecisionId` nullable

For each attempt question, current effective grade is the latest accepted final decision according to business rules, not arbitrary last-write-wins.

Choice auto-grading creates `AUTO` decisions. Text AI import creates suggestions only. Assistant confirmation creates final decisions.

## 20. Result publication

Optional separate `AttemptResultPublication` is not required initially if publication is session-level. Effective student result access depends on:
- attempt grading status;
- session `resultsPublishedAt`;
- session release mode.

If later per-student overrides are needed, add an explicit table instead of overloading attempt status.

## 21. AuditLog

Append-only administrative audit trail.

Fields:
- `id`
- `adminUserId` nullable for system jobs
- `action`
- `entityType`
- `entityId`
- `reason` nullable
- `metadataJson` sanitized
- `createdAt`
- optional request ID

Audit at minimum:
- admin login/logout/revoke;
- roster imports;
- question publish/archive;
- template publish;
- session schedule/open/close/archive;
- passcode generation/rotation (never passcode value);
- attempt reopen/invalidate/session replacement;
- grade finalization/override;
- results publication/unpublication if supported.

## 22. ExportJob / ImportJob (optional implementation detail)

If exports/imports stay synchronous and small in v1, separate job tables are not mandatory. If background processing is introduced, model explicit jobs with state/progress/errors rather than hiding them in audit logs.

## 23. DurableJob

If a PostgreSQL job library manages its own schema, use that rather than duplicating a generic job table.

Initial scheduled job:
- finalization of an attempt at `expiresAt`.

Correctness rule: even if the worker misses/delays this job, API access still recognizes expiry and atomically finalizes before processing further writes.

## 24. Selection algorithm invariants

Given a published template version and eligible question revision set:
- only published, non-archived questions from the same subject;
- no duplicate source question within one attempt;
- each selected revision satisfies its rule;
- all rule counts are satisfied;
- points are assigned from template rule snapshot, not later question default edits;
- random seed is persisted;
- output order is shuffled if configured;
- option order is shuffled if configured;
- grading keys use option IDs and remain valid after shuffling.

The selection implementation must be deterministic for a given seed and input set where practical, so an attempt can be audited/reproduced.

## 25. Score precision

Prefer integer points for v1 unless partial scoring requires decimals. If decimals are supported, use a fixed database decimal precision and one centralized rounding policy. Never rely on floating-point equality for grades.

## 26. Seed data

Development seed should create:
- one admin user from env-provided dev credentials or documented generated credentials;
- subjects including OIB;
- at least 24–32 fake students/enrollments;
- at least 32 realistic OIB questions across 8 topics, mixing choice and text types;
- one published 10-question / 20-point template;
- one scheduled/open demo session;
- no real student personal data.

If OIB content is derived from `predmeti-ftn`, treat that repository as read-only source material and do not create a runtime dependency or submodule.
