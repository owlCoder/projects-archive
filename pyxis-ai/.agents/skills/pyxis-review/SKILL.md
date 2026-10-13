---
name: pyxis-review
description: Review PYXIS changes for tenant leaks, rack contention, atomic audit and module boundaries, with actionable evidence.
---

Read the changed code and the matching acceptance criteria. Prioritize a concrete
authorization bypass, race, partial write or contract regression over style feedback.

Check ownership on GET, list, cancel and fulfil; ensure request bodies cannot choose
the actor's tenant. Verify inactive ancestors and overlap checks are made under the
same transaction boundary. Check future intervals are UTC and half-open, weight comes
from the asset port, and an installed asset has one active location.

For persistence changes inspect the migration and execute PostgreSQL integration
tests. For frontend changes verify visible error codes, unavailable data and accessible
U ordering. Record actual review findings with file/line and reproducible consequences.

Use `python3 scripts/dev/review.py --uncommitted` for local changes, or `--base origin/main`
for a committed feature branch. This calls the installed Codex reviewer. A zero CLI
exit code is not proof that findings were resolved or that a human approved the PR.

For R1-04, verify atomic lifecycle/placement/history/audit, unique serial and bulk rollback, server component state rules, RMA release and explicit reinstallation. Use the added story/plan documents and preserve the original root AGENTS source copy. UI references are documented in docs/design/ui-reference.md.
