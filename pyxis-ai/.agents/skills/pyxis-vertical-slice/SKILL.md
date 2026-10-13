---
name: pyxis-vertical-slice
description: Implement a PYXIS R1 story across Domain, Application, PostgreSQL, API and React, preserving module ownership and acceptance evidence.
---

Read the matching story in `docs/stories/PYXIS_R1_User_Stories.md` and the relevant
section of `docs/plans/PYXIS_R1_Implementacioni_Plan.md`. Root `AGENTS.md` sets the original scope; the human-added R1-04 scope in `docs/plans/R1-04-Implementation.md` and `docs/stories/PYXIS_R104_User_Stories.md` overrides its original out-of-scope note.

Keep shared physical resources separate from tenant-owned reservations. All reads
and writes must use the verified actor and application policies. Resolve cross-module
information through the module's declared port, never another module's internal DbSet.

Implement and exercise the vertical behavior, including its form and negative result.
For rack changes, test contention against PostgreSQL and verify parent status inside
the same transaction. A DTO or UI-only form is not a completed story.

Run `python3 scripts/dev/check.py fast`; use `full` for persistence, contract or
integration changes. Record actual commands and outcomes in the appropriate sprint
document. Keep review pending until a real review occurs.

For R1-04, verify atomic lifecycle/placement/history/audit, unique serial and bulk rollback, server component state rules, RMA release and explicit reinstallation. Use the added story/plan documents and preserve the original root AGENTS source copy. UI references are documented in docs/design/ui-reference.md.
