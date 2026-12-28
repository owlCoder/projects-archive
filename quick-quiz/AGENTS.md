# Quick Quiz agent instructions

Read before editing this repository.

## Source of truth

1. `docs/PRODUCT_SPEC.md`
2. `docs/ARCHITECTURE.md`
3. `docs/DESIGN_SYSTEM.md`
4. `docs/DATA_MODEL.md`
5. `docs/ADMIN_INFORMATION_ARCHITECTURE.md`
6. `docs/TERRA_PROMPT.md` for the current full-MVP implementation mission

If code and docs conflict during the initial implementation, fix the code to match the docs unless an ADR explicitly records a justified change.

## Non-negotiables

- Never modify `owlCoder/predmeti-ftn`; it is read-only reference material only.
- Use latest stable mutually-compatible dependencies, never prereleases without an ADR.
- Node 24 LTS + pnpm 12 baseline.
- Custom light-first Academic Precision UI; dark mode supported.
- Use `@tapizlabs/ui` as the primary web design-system primitive/icon package. Compose its `Button`, form controls, `Surface`, `PageHeader`, modal, state and feedback primitives rather than reimplementing them. Quick Quiz keeps its own Academic Precision layouts and product-specific CSS on top.
- For proven `@tapizlabs/ui` composition patterns, use `owlCoder/tapiz-lms/apps/web` as a read-only implementation reference. In particular, prefer DS `FormError`, `InfoBanner`, `BaseModal`/`ConfirmDialog`, `PageHeader`, `Surface`, `LoadingState`, `ErrorState`, `EmptyState` and canonical buttons/inputs over page-local equivalents.
- Import the Tapiz theme layers (`theme.css`, `tailwind-theme.css`, `fonts.css`) once at the web app root. Use the Tapiz `ocean` skin and `.dark` class-based dark mode unless a later design ADR changes this.
- Do not copy Tapiz LMS product-specific layout, i18n, SDK, or role assumptions into Quick Quiz. Reuse the design-system patterns, not the LMS application architecture wholesale.
- Do not reintroduce `@quick-quiz/ui` into `apps/web` for primitives already supplied by `@tapizlabs/ui`; the local package may remain for compatibility until it is deliberately removed from the workspace.
- No generic shadcn/generated dashboard aesthetic.
- Frontend feature architecture and public feature APIs.
- Backend modular Clean Architecture.
- One primary responsibility per file.
- No mega pages/services/repositories.
- Open student self-registration is the default examination workflow. Assistants must not be forced to pre-create or manually enroll every student for ordinary tests; restricted rosters are optional.
- `/admin/students` is an automatically populated student directory/dossier, not a mandatory pre-test setup screen.
- Prefer contextual hierarchy where records naturally belong together: `Predmet → pitanja → šabloni → testovi → rezultati` and `Student → predmet → test → pokušaj`. Keep flat tables for global search/filter workflows.
- Server-authoritative timing, attempt state and grading.
- Immutable attempt snapshots.
- Correct answer keys must never reach student API payloads.
- Autosave = local recovery + server persistence.
- Anti-cheat events are signals for review, not automatic guilt/point penalties.
- AI grading import is suggestion-only until an assistant confirms it.
- No real secrets or real student personal data in repository/seed.

## Before pushing

Run from a clean local checkout:

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

If dependencies changed, commit the resulting `pnpm-lock.yaml` update before pushing. Also recreate/seed an empty PostgreSQL database and manually exercise the OIB demo flow.
