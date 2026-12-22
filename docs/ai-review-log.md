# AI Review Log

AI reviews return findings only. The project owner decides what to apply, and each decision is logged here (CLAUDE.md).
One section per review round.

**Columns:**
- **Status:** the reviewer's verdict.
- **Decision:** the owner's call.
- **Applied in:** where a fix landed, or "—" if nothing changed.

## DESIGN-R1 (22 Dec 2026): design compliance review

- Reviewer: Claude Code (AI design review). Owner decision: "defaults OK" (22 Dec 2026).
- Scope: `docs/architecture.md`, `docs/design/data-model.md`, `docs/design/interfaces.md` and `docs/adr/0001-playwright-javascript-pom.md`, checked against `docs/srs.md` v1.2.
- The full matrix is in `docs/design/compliance-review.md`. This table logs every Partial, Missing and Conflict row (38).

| # | SRS ID | Status | Finding | Decision | Applied in |
|---|---|---|---|---|---|
| 1 | FR-REG-02 | Partial | The client-side check and "no request sent" are not designed | Fix design | arch §9 |
| 2 | FR-REG-04 | Conflict | The API allows 6+ char passwords; the SRS requires 8+ with upper, digit and symbol | Accept as is: possible defect or SRS gap; tests assert the SRS | — |
| 3 | FR-AUTH-02 | Conflict | 404 "User not found" vs 400; the UI says "incorrect email" for a wrong password | Accept as is: `test.fail()` with an `srs-gap` annotation | — |
| 4 | FR-AUTH-03 | Partial | The client-side check and "no request sent" are not designed | Fix design | arch §9 |
| 5 | FR-AUTH-04 | Partial | Logout revocation, `tt_token` removal and browser Back are `[verify]` | Accept as is: blocked on `[verify]` | — |
| 6 | FR-AUTH-05 | Partial | How the client-side route guard works is undocumented | Accept as is: blocked on `[verify]` | — |
| 7 | FR-EVT-01 | Partial | "Upcoming only" is not in the spec; the card fields are `[verify]` | Accept as is: blocked on `[verify]` | — |
| 8 | FR-EVT-07 | Partial | The "No description provided." case is missing; the foreign-id case needs a second account | Fix design (empty description); the foreign id waits for the account decision | arch §9 |
| 9 | FR-BKG-01 | Partial | UI validation is not designed; "10-digit phone" vs "≥10 chars" | Fix design | arch §9, arch §8.1 |
| 10 | FR-BKG-04 | Partial | No idempotency key; the protection is UI-only | Accept as is: the UI test owns it | — |
| 11 | FR-TKT-01 | Partial | The page size of 5 and the card fields are not designed | Fix design | arch §8.1 |
| 12 | FR-TKT-02 | Partial | Whether a cancelled booking leaves the list or shows `cancelled` is `[verify]` | Accept as is: blocked on `[verify]` | — |
| 13 | FR-TKT-05 | Partial | Needs a second account | Accept as is: waiting for the account decision | — |
| 14 | API-01 | Conflict | The spec's 400 body has no `details[]` | Accept as is: triage item | — |
| 15 | API-02 | Partial | The wrong-password response is `[verify]`; it contradicts FR-AUTH-02 inside the SRS | Accept as is: blocked on `[verify]` | — |
| 16 | API-03 | Partial | The expired-token case can't be tested; `userId` vs `id` | Accept as is: blocked on `[verify]` | — |
| 17 | API-05 | Partial | Inverted price/date ranges and the case-insensitive `city` match are not tested | Fix design | IF-05 |
| 18 | API-06 | Partial | The foreign own-event case needs a second account | Accept as is: waiting for the account decision | — |
| 19 | API-08 | Conflict | The spec's 400 body has no `details[].field`; the phone rule is "≥10 chars" | Accept as is: triage item | — |
| 20 | API-10 | Partial | The repeat-cancel code and a double seat release are `[verify]` | Accept as is: blocked on `[verify]` | — |
| 21 | API-11 | Partial | Designed, but blocked on a second account | Accept as is: waiting for the account decision | — |
| 22 | API-14 | Partial | No shared error-body leak check; public `dbStatus` | Fix design | arch §6, IF §2 |
| 23 | API-15 | Partial | The threshold and window are `[verify]` | Accept as is: placement fixed by C5 | — |
| 24 | NFR-PERF-01 | Missing | No p95 measurement | Fix design | arch §9 |
| 25 | NFR-PERF-02 | Missing | No 3 s page-load check | Fix design | arch §9 |
| 26 | NFR-PERF-03 | Partial | No check that a busy indicator appears within 0.5 s | Fix design | arch §9 |
| 27 | NFR-SEC-02 | Partial | Blocked on a second account | Accept as is: waiting for the account decision | — |
| 28 | NFR-SEC-03 | Missing | No check of the HTTP→HTTPS redirect | Fix design | arch §9 |
| 29 | NFR-SEC-04 | Conflict | 404 "User not found" allows account enumeration | Accept as is: triage item | — |
| 30 | NFR-SEC-05 | Partial | The rate-limit threshold is `[verify]` | Accept as is: blocked on `[verify]` | — |
| 31 | NFR-SEC-06 | Partial | Can't be tested in one run | Accept as is: blocked on `[verify]` | — |
| 32 | NFR-A11Y-01 | Missing | No axe-core scan | Fix design (`@axe-core/playwright` proposed, not installed) | arch §9, ADR Neutral |
| 33 | NFR-A11Y-02 | Missing | No keyboard-only flow | Fix design | arch §5 F10, arch §9 |
| 34 | NFR-A11Y-03 | Partial | Linking errors to their field is not designed | Fix design | arch §9, ADR UI layer |
| 35 | NFR-A11Y-04 | Partial | Dialog focus rules are not in the design docs | Fix design | arch §9, ADR UI layer |
| 36 | NFR-USE-01 | Missing | Error placement and focus on the first invalid field are not designed | Fix design | arch §9 |
| 37 | NFR-USE-02 | Missing | Money format is not designed | Fix design | arch §9 |
| 38 | NFR-COMP-02 | Partial | The ADR has no mobile project | Fix design | ADR Projects (`ui-mobile`) |

**Inconsistencies and gold plating (same round)**

| # | Finding | Decision | Applied in |
|---|---|---|---|
| C1 | Design docs cite SRS v2.0; the current file is v1.2 | Fix | arch, DM, IF source lines |
| C2 | Stale "FR-SEAT-01..04 seat-map gap" claim | Fix | arch §7 R4, §8.1, §8.3 D4; DM key finding; IF-07, IF §3 #5 |
| C3 | arch R1 contradicts the ADR on workers | Fix | arch §7 R1 |
| C4 | IF-15 cleanup contradicts the ADR `ownEvent` fixture | Fix | IF-15 |
| C5 | The rate-limit test can lock out the next setup login | Fix | IF-02 |
| GP1 | DM VENUE, SEAT, BOOKING_SEAT, D3 | Trim: labelled speculative | DM key finding, L1 notes, source table |
| GP2 | Extra IF-15 own-event validation | Trim to API-12/13 cases | IF-15 |
| GP3 | IF-19 `/health` field contract | Trim to the exposure check | IF-19 |
| GP4 | IF-24, IF-20, IF-22, IF-04, IF-13 extras, Ajv | Keep (Ajv still pending) | — |

**Still open for the owner:**
1. Second account (`TT_EMAIL_2`).
2. `@axe-core/playwright` dependency.
3. Ajv dependency.

## STRATEGY-R2 (22 Dec 2026): QA strategy review

- Reviewer: Claude Code (`/review-qa-strategy`, senior QA lead role).
- Scope: `docs/qa-strategy.md` v1, checked against `docs/srs.md` v1.2 and `docs/architecture.md`.
- Owner decision (22 Dec 2026): apply findings 1, 4, 5 and 6; the others are not applied in this round. The strategy is now v1.1.

| # | Severity | Finding | SRS ID | Decision | Applied in |
|---|---|---|---|---|---|
| 1 | Critical | Data isolation (P1) could exit "blocked", so IDOR could ship untested | FR-TKT-05, API-11, NFR-SEC-02 | **Applied:** no P1 security ID may be blocked at exit; a manual two-browser check is required until the second account exists | strategy §3 techniques, §4 row, §6 exit 1, §10 |
| 2 | High | Expired token has no planned test; the app's JS sets `tt_token_expires` but never reads it [verify] | FR-AUTH-06, API-03, NFR-SEC-06 | Not applied in this round | — |
| 3 | High | The FR-REG-01 / API-01 success path (new account) can't run under the own-account rule | FR-REG-01, API-01 | Not applied: still waiting for the throwaway-account decision | — |
| 4 | High | Double-submit measurement breaks at the 9-booking cap and with parallel workers | FR-BKG-04, FR-BKG-05 | **Applied:** count per own event, pre-check < 8 live bookings, `@account-exclusive`, record what a duplicate API POST does | strategy §3 techniques |
| 5 | Medium | No technique named for oversell or a stale availability count | NFR-REL-02, FR-SEAT-04, FR-SEAT-06 | **Applied:** parallel `POST /bookings` on a 2–3 seat own event; two-context stale-count UI test | strategy §3 techniques |
| 6 | Medium | Exit criteria not measurable: "flaky", "covered" and the rate-limit spacing were undefined | API-15 | **Applied:** flaky = passed only on retry or different results on the same commit; covered = executed test or recorded manual result; spacing ≥ window from `Retry-After` [verify] | strategy §6 exit 3, 4, 6 |
| 7 | Medium | axe is conditional, so NFR-A11Y-01 can be skipped; no exit check for A11Y-03/04; contrast not mentioned | NFR-A11Y-01..04 | Not applied in this round | — |
| 8 | Medium | 3 s and 0.5 s timing checks are flaky on a shared public site | NFR-PERF-02, NFR-PERF-03, NFR-REL-03 | Not applied in this round | — |
| 9 | Medium | Boundary and negative cases not planned explicitly; phone "10-digit" vs "≥10 chars" | FR-SEAT-02, FR-BKG-01, API-04, API-05, API-08 | Not applied in this round | — |
| 10 | Low | "availableSeats never < 0" and seat release on clear-all can't be proven without DB access; no injection charter | NFR-REL-02, API-16, — (SRS gap) | Not applied in this round | — |
