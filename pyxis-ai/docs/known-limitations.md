# Poznata ograničenja i review stanje

- Scope je R1-01–03 sa devet proširenja. Nema R1-04 lifecycle servisa, punog R1-08/09 IAM-a, telemetry-ja, fizičkog kontrolera vrata, DR engine-a, napajanja ili hlađenja. Prostorno prihvaćena instalacija nije dokaz ukupne infrastrukturne instalabilnosti.
- Production backend validira JWT/OIDC, ali stvarni asset/identity/entitlement adapteri i produkcioni UI login nisu konfigurisani; operacije koje zavise od njih fail-closed. Lokalni demo ne zahteva cloud naloge ili API ključeve.
- Jedna globalna transakciona brava je namerna R1 throughput cena. Veliki inventar će zahtevati finije determinističke brave, DB-side paging i bulk capacity read projection. Trenutno paginiramo site, own reservations i zone inventory; mali parent-scoped hierarchy/history skupovi se čitaju u memoriju. Ne predstavljamo ovo kao benchmark skaliranja.
- Generalni Idempotency-Key/TTL cache nije uveden. Rezervacije imaju persisted actor/requestKey; install/move koriste jedinstveni asset i prirodnu istu poziciju. Stale version i promenjeni parent/asset mogu odbiti kasniji retry.
- Demo seed rezervacije čuva prvobitni period; nakon isteka služi istoriji. Ne menja se automatski pri restartu. Ručno promenjena ili blokirana demo infrastruktura nije resetovana.
- Native Codex hookovi zahtevaju trust u `/hooks`; Git hookovi su lokalno instalirani. Git pre-push ne može dokazati ljudsko review odobrenje, niti sam postaviti GitHub branch protection. Ne tvrdimo da je server-side main zaštita konfigurisana.
- Human review, cross-team contract acceptance i merge odobrenje ostaju PENDING. Test fixture identiteti nisu ljudski revieweri. Stanje stvarnog AI review-a i CI-ja beleži se odvojeno u `docs/testing/verification.md`.
