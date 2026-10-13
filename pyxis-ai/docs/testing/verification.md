# Stvarna verifikacija · 2026-10-13

Komanda: `python3 scripts/dev/check.py full`, poslednji završen prolazan lokalni run u 09:50 (Europe/Belgrade); kanonski machine timestamp je u `.local/checks/latest.json`. Ne koristimo simulirane D oznake kao timestamps.

| Provera | Stvarni rezultat |
|---|---|
| Locked NuGet restore, .NET format/build | PASS; build 0 warnings /0 errors |
| Domain/Application/Contracts/Architecture | 20/12/3/4 passed |
| PostgreSQL Testcontainers + WebApplicationFactory + JWT | 45 passed |
| npm ci/lint/typecheck/Vite build | PASS |
| React Vitest | 7 passed |
| Playwright Chromium | 4 passed; 6.7 s |
| Empty migration + idempotent baseline/demo seed | PASS u disposable PostgreSQL |
| OpenAPI generated client consistency | PASS |
| npm audit i NuGet transitive advisories | 0 prijavljenih ranjivosti |
| Root AGENTS source comparison | cmp PASS, identičan dostavljenom PYXIS_AGENTS.md |
| Repo skills schema validation | tri quick_validate provere PASS |
| Git hooks | core.hooksPath=.githooks; native hooks trust još PENDING |
| AI code review | GPT-5.5 review izvršen; četiri P2 nalaza potvrđena failing testovima i ispravljena. Ponovni review gate PENDING |
| Remote CI / human approval | PENDING; lokalni prolaz nije udaljeni CI run |

Otkrivene/ispravljene regresije: inline accessible labels za select forme; potvrda uspeha je nestajala pri remount-u (globalna notification potvrda); delimična domain izmena posle invalidnog field-a (failing test OLD→NEW reprodukovan, pa fix i20 domain pass); unknown postojeća masa za weight heuristic; own cancellation audit scope; ef relational assembly version konflikt. Četiri potvrđena review buga su ispravljena uz četiri failing-before/passing-after regresije i dodatnu expiry retry proveru; review i poznata integraciona ograničenja imaju odvojeno stanje.

Sirova evidencija: `.local/checks/latest.json`, `.local/test-results/*.trx`, `.local/e2e/results.json`, `.local/e2e/rack-demo.png`, `.local/reviews/*.log`. U ove fajlove se ne upisuju lažni prolazi. Native hook trust se ne menja skriptom; Git pre-commit dokaz biće zabeležen posle stvarnog commit-a.

Native hook skripta: SessionStart validan JSON, Stop/recursion guard validan JSON, Stop sa stvarnim fast checks PASS. Pre-push synthetic main guard odbija refs/heads/main. Dvostruki lokalni stop/start čuva seed asset, buduću rezervaciju i kapacitet4U; API/web PID-ovi ponovo rade. Native runtime trust ostaje PENDING.

Review evidencija: .local/reviews/20261013T073421Z.log; finding→fix→test: admission-before-key → key lookup pre mutable admission → ReviewRetryReturnsPersistedReservationAfterSiteClosure/ReviewRetryKeepsItsResultAfterTheOriginalWindowExpires; delete child/status → empty Draft guard → ReviewDeleteRequiresEmptyDraftIncludingPlanAndResponsibleRefs; zone lockout → ACCESS_POLICY_LOCKOUT → ReviewAccessPolicyRejectsAdminLockout; inactive capacity → BlockedU i parent-aware aggregation → ReviewInactiveRackAndClosedParentsHaveBlockedCapacity. U snapshot-u se fizički slobodno, ali nedostupno U prikazuje kao Blocked.
