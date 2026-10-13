---
name: pyxis-verification
description: Verify PYXIS locally using clean migrations, idempotent seed, PostgreSQL race tests and the three-sprint React workflow.
---

Run `python3 scripts/dev/check.py fast` for local feedback and `full` before integration.
The full gate includes .NET format/build/tests, npm lint/types/unit/build, dependency
advisories and Playwright. Read the scripts to understand DB and simulator setup.

Use disposable Testcontainers databases for integration tests. Keep existing local
Tapiz and Pyxis volumes intact. Exercise cross-tenant negative requests with distinct
principals, and demonstrate a concurrent overlapping reservation has at most one winner.

Record test commands, counts and failures from actual execution in `docs/testing/`.
Distinguish local success from remote CI, pending review and incomplete story criteria.
