# ADR 002 — Freeze session candidate revision pools at scheduling

## Status

Accepted.

## Context

Question Bank content is revisioned and can continue changing after an exam sitting is prepared. If attempt generation queried the live Question Bank at each student start, two students in the same sitting could receive variants built from different published revisions simply because an assistant published a question between their start times.

## Decision

Scheduling an exam session freezes the eligible **QuestionRevision pool per template rule** in `ExamSessionCandidate`.

Each frozen row records:

- session identity;
- stable Question identity;
- exact QuestionRevision identity;
- template rule order;
- `pointsEach` from the published template rule.

A revision may be eligible for more than one rule, so uniqueness is `(examSessionId, revisionId, ruleOrderIndex)`, not merely `(examSessionId, revisionId)`.

The frozen rows are candidate pools, not a pre-generated student test. At attempt start the server uses the persisted attempt seed to select a feasible unique set across the frozen rule pools. Question ordering and option ordering then follow the immutable template version settings.

`AttemptQuestion` stores the selected `sourceRevisionId` and immutable presentation/grading snapshots. Later Question Bank or template edits therefore cannot change an existing session's eligible content or an existing attempt.

## Consequences

- All students in one scheduled sitting draw from the same audited revision pools.
- Different students can still receive deterministic variants.
- Rescheduling a draft/scheduled session deliberately refreshes its frozen pool; normal Question Bank edits do not.
- Session scheduling can fail if the current published bank no longer satisfies the published template version.
- Candidate-pool storage grows with `sessions × rule memberships`, which is acceptable for the expected academic cohort and question-bank sizes.
