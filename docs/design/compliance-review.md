# TicketTrail: Design Compliance Review (DESIGN-R1)

> Date: 22 Dec 2026. Reviewer: Claude Code (AI design review). Decisions: the project owner ("defaults OK", 22 Dec 2026).
> Checked: `docs/architecture.md` (arch), `docs/design/data-model.md` (DM), `docs/design/interfaces.md` (IF),
> `docs/adr/0001-playwright-javascript-pom.md` (ADR), against `docs/srs.md` v1.2. `docs/srs.md` was not edited.
> Scope: every P1 functional requirement, every API requirement (P2/P3 marked), and every NFR (the SRS gives NFRs no priority).
> Findings and decisions are logged in `docs/ai-review-log.md` under round DESIGN-R1.

**Status legend:**
- **Compliant:** the design covers the requirement and agrees with it.
- **Partial:** the design covers it, but parts are missing, blocked or `[verify]`.
- **Missing:** no design element covers it.
- **Conflict:** the design or the spec contradicts the SRS. Every Conflict is a possible defect or SRS gap; no side is picked.

The Status column shows the result **before** the fixes. The Decision column says what was applied.

## 1. Functional requirements (P1)

| SRS ID | Covered by | Status | Evidence | Action | Decision |
|---|---|---|---|---|---|
| FR-REG-01 | arch F1; IF-01; ADR `RegisterPage` | Compliant | IF-01 covers the 201 `token` + `user`. F1 ends on home. | — | — |
| FR-REG-02 | IF-01 (API side only) | Partial | The client-side check and "no request sent" are not designed. | Add a UI request-count check | **Fix design:** arch §9 (request counter) |
| FR-REG-03 | IF-01 | Compliant | 400 "Email already registered". Where the message appears stays `[verify]` in the SRS. | — | — |
| FR-REG-04 | IF-01; arch §8.1 | Conflict | The spec requires only 6+ characters. The SRS requires 8+ with an uppercase letter, a digit and a symbol. | Log as a possible defect or SRS gap | **Accept as is:** triage item. The UI test asserts the SRS; the API test records what the server does |
| FR-AUTH-01 | arch F2, §6; IF-02 | Compliant | Login locators were confirmed on 13 Dec. | — | — |
| FR-AUTH-02 | IF-02; arch §8.3 D1–D3 | Conflict | The spec gives 404 "User not found" vs 400 for a wrong password. The UI shows "incorrect email" for a wrong password. | Already in SRS §6.3 #1–3 | **Accept as is:** the test runs as `test.fail()` with an `srs-gap` annotation |
| FR-AUTH-03 | none | Partial | The client-side messages and "no request sent" are not designed. | Same as FR-REG-02 | **Fix design:** arch §9 (request counter) |
| FR-AUTH-04 | IF-03; arch §4.6; ADR `ui-auth` | Partial | There is no logout endpoint. Removing `tt_token`, server-side revocation and browser Back are all `[verify]`. | Capture the logout behaviour | **Accept as is:** blocked on `[verify]` |
| FR-AUTH-05 | IF-04; ADR `ui-auth` | Partial | The redirect is client-side only (SRS §6.2 #7). How the guard works is not documented. | Document the guard | **Accept as is:** blocked on `[verify]` |
| FR-EVT-01 | IF-05; arch §8.1 | Partial | Date order is designed. "Upcoming only" is not in the spec, and the card fields are `[verify]`. | Answer SRS §6.1 (past events) | **Accept as is:** blocked on `[verify]` |
| FR-EVT-07 | IF-06; arch F4 | Partial | The "No description provided." case is not designed. The foreign-id case needs a second account. | Add the empty-description case | **Fix design:** arch §9 (own event with no description). The foreign-id part still waits for the second-account decision |
| FR-SEAT-01 | IF-06; arch F4 | Compliant | Count-based, which matches the SRS glossary. | Remove the stale gap claim (C2) | Covered by C2 |
| FR-SEAT-02 | IF-07 | Compliant | The + control is capped at min(10, available). | C2 | Covered by C2 |
| FR-SEAT-03 | IF-07 | Compliant | The form is hidden when sold out (mocked). | — | — |
| FR-SEAT-04 | IF-08; DM L1 idea 3 | Compliant | Two-context stale-count test. | — | — |
| FR-SEAT-06 | IF-16; ADR `ownEvent` | Compliant | Seats drop by exactly Q, checked on own events only. | — | — |
| FR-BKG-01 | IF-08 | Partial | The UI messages, the prefilled email and "no request while invalid" are not designed. The SRS asks for a "10-digit phone", but the API checks "≥10 chars". | Add UI validation; log the phone rule | **Fix design:** arch §9, plus an arch §8.1 row for the phone rule (possible defect or SRS gap) |
| FR-BKG-02 | IF-08 | Compliant | Reference regex, "Booking confirmed!", `confirmed`. | — | — |
| FR-BKG-04 | IF-08; arch R7 | Partial | There is no idempotency key, so the protection is UI-only. | — | **Accept as is:** the UI test owns it; the API behaviour is `[verify]` |
| FR-TKT-01 | IF-09 | Partial | The page size of 5 and the card fields are not designed. | Add the page size of 5 | **Fix design:** arch §8.1 page-size row |
| FR-TKT-02 | IF-12; arch §5.1 | Partial | Whether a cancelled booking leaves the list or shows `cancelled` is `[verify]`. | Answer SRS §6.1 Q1 | **Accept as is:** blocked on `[verify]` |
| FR-TKT-05 | IF-10; arch F8, R6; ADR | Partial | Needs a second account. | Owner decision | **Accept as is:** waiting for the second-account decision |

## 2. API requirements

| SRS ID | Covered by | Status | Evidence | Action | Decision |
|---|---|---|---|---|---|
| API-01 | IF-01 | Conflict | The spec's 400 body has no `details[]` (SRS §6.3 #5). | Check the live body | **Accept as is:** triage item |
| API-02 | IF-02 | Partial | The wrong-password 400 "Invalid credentials" is `[verify]`, and the UI text differs (D2). API-02 contradicts FR-AUTH-02 inside the SRS. | Capture the live response | **Accept as is:** blocked on `[verify]` |
| API-03 | IF-03, IF-04 | Partial | The expired-token case can't be tested in one run. `userId` vs `id` differs. | Out of scope until the token lifetime is known | **Accept as is:** blocked on `[verify]` |
| API-04 | IF-05 | Compliant | Default limit, 400 cases, pagination. | — | — |
| API-05 | IF-05 | Partial | `maxPrice<minPrice`, `to<from` and the case-insensitive `city` match are not tested. | Add the cases | **Fix design:** IF-05 Semantics |
| API-06 | IF-06 | Partial | The foreign own-event case needs a second account. | Owner decision | **Accept as is:** waiting for the second-account decision |
| API-07 | IF-08, IF-16 | Compliant | Reference, `totalPrice`, seat decrement. | — | — |
| API-08 | IF-08 | Conflict | The spec's 400 body has no `details[].field`. The phone rule is "≥10 chars". | Check the live body | **Accept as is:** triage item |
| API-09 | IF-09, IF-11 | Compliant | Filters, order, lookup by reference. | — | — |
| API-10 | IF-12, IF-17 | Partial | The repeat-cancel code and a double seat release are `[verify]`. | Answer SRS §6.1 Q2 | **Accept as is:** blocked on `[verify]` |
| API-11 | IF-10/11/13; arch F8, R10; ADR | Partial | Fully designed, but blocked on a second account. | Owner decision | **Accept as is:** waiting for the second-account decision |
| API-12 (P2) | IF-15 | Compliant | 403 on featured events. | — | — |
| API-13 (P2) | IF-15, IF-18; ADR | Compliant | 7th-event replacement and cascade delete. | — | — |
| API-14 (P2) | IF-19; DM L0 idea 3 | Partial | Leak checks on error bodies are only a test idea. Public `dbStatus` is a possible defect. | Add a shared error-body check | **Fix design:** arch §6 seam row, IF §2 intro |
| API-15 (P3) | IF-02 | Partial | The threshold and window are `[verify]`. | See C5 | **Accept as is:** blocked on `[verify]`. Test placement fixed by C5 |
| API-16 (P3) | IF-13, IF-14 | Compliant | Validation and `deleted` count. Seat release is `[verify]`. | — | — |

## 3. Non-functional requirements

| SRS ID | Covered by | Status | Evidence | Action | Decision |
|---|---|---|---|---|---|
| NFR-PERF-01 | arch §8.1 (gap note) | Missing | No p95 measurement is designed. | Design a timing spec | **Fix design:** arch §9 (nightly, informational) |
| NFR-PERF-02 | none | Missing | The 3 s page budget is not mentioned. | Timed navigation assertion | **Fix design:** arch §9 |
| NFR-PERF-03 | arch §6; ADR | Partial | The 15 s cap is covered. A busy indicator within 0.5 s is not designed. | Delay plus indicator check | **Fix design:** arch §9 |
| NFR-SEC-01 | IF-01, IF-03; DM L0 idea 2 | Compliant | | — | — |
| NFR-SEC-02 | arch F8 | Partial | Blocked on a second account. | Owner decision | **Accept as is:** waiting for the second-account decision |
| NFR-SEC-03 | none | Missing | The HTTP→HTTPS redirect is not designed. | One API check | **Fix design:** arch §9 |
| NFR-SEC-04 | IF-02; arch §8.3 | Conflict | 404 "User not found" reveals that an account doesn't exist. | Already in SRS §6.3 #3 | **Accept as is:** triage item |
| NFR-SEC-05 | IF-02 | Partial | The threshold is `[verify]`. | See C5 | **Accept as is:** blocked on `[verify]` |
| NFR-SEC-06 | IF-03; arch R5 | Partial | Can't be tested in one run. | Open question | **Accept as is:** blocked on `[verify]` |
| NFR-A11Y-01 | none | Missing | No axe-core and no dependency decision. | Add to the design | **Fix design:** arch §9, ADR Neutral. `@axe-core/playwright` is **proposed, not installed** |
| NFR-A11Y-02 | none | Missing | The keyboard-only flow is not designed. | Add a flow | **Fix design:** arch §5 F10, arch §9 |
| NFR-A11Y-03 | ADR locator rule | Partial | Linking errors to their field is not designed. | Make it explicit | **Fix design:** arch §9, ADR UI layer |
| NFR-A11Y-04 | ADR `ConfirmDialog` | Partial | The focus rules were only in the plan file. | Make them explicit | **Fix design:** arch §9, ADR UI layer |
| NFR-USE-01 | none | Missing | Error placement and focus on the first invalid field are not designed. | Add | **Fix design:** arch §9 |
| NFR-USE-02 | none | Missing | Money format is not designed. | Shared helper | **Fix design:** arch §9 |
| NFR-COMP-01 | ADR nightly projects | Compliant | | — | — |
| NFR-COMP-02 | ADR Context only | Partial | The ADR's Decision has no mobile project. | Add one | **Fix design:** ADR `ui-mobile` project |
| NFR-REL-01 | IF-16, IF-17; DM | Compliant | | — | — |
| NFR-REL-02 | IF-16; DM; ADR | Compliant | | — | — |
| NFR-REL-03 | IF-21; ADR `chaos` | Compliant | The UI `?chaos=1` switch is `[verify]`. | — | — |

## 4. Totals (before fixes)

| Group | Compliant | Partial | Missing | Conflict |
|---|---|---|---|---|
| FR P1 (22) | 9 | 11 | 0 | 2 |
| API (16) | 6 | 8 | 0 | 2 |
| NFR (20) | 5 | 7 | 7 | 1 |

Decisions on the 38 non-compliant rows:

| Decision | Rows | Of which |
|---|---|---|
| Fix design | 18 | FR 5, API 2, NFR 11 |
| Accept as is | 20 | 5 Conflicts, 15 blocked Partials |

## 5. Cross-document inconsistencies

| # | Finding | Decision |
|---|---|---|
| C1 | arch, DM and IF cite `docs/srs.md` v2.0; the current file is v1.2 | **Fix:** source lines updated |
| C2 | arch §8.1, R4, D4, the DM key finding and IF-07/§3 #5 call FR-SEAT-01..04 a seat-map gap. SRS v1.2 defines seats as counted. | **Fix:** reworded as "not a gap under SRS v1.2" |
| C3 | arch R1 (`workers: 1` or one account per worker) contradicts the ADR (`workers: 2`, worker-owned events) | **Fix:** R1 points to ADR-0001 |
| C4 | IF-15 cleanup ("`afterEach`, serial") contradicts the ADR (worker-scoped `ownEvent`) | **Fix:** IF-15 aligned with the ADR |
| C5 | The IF-02 rate-limit test may lock the next run's setup login if the limit is per IP | **Fix:** the test runs last in the `@account-exclusive` step. Per-IP vs per-email is `[verify]` |

## 6. Gold plating

| Element | Decision |
|---|---|
| DM VENUE, SEAT, BOOKING_SEAT, D3 Seats | **Trim:** labelled speculative (not tested). The diagrams are unchanged |
| DM `passwordHash`, `createdAt`, `ownerUserId`, BOOKING `userId` | Keep as notes (already `[verify]`) |
| IF-15 extra own-event validation | **Trim:** limited to the API-13 cases plus API-12 403 and the 404 |
| IF-19 `/health` field contract | **Trim:** exposure check only (API-14) |
| IF-24 OpenAPI drift test | Keep (no SRS ID; cheap health check) |
| IF-22 event images, IF-04 `userId`/`id` check, extra IF-13 inputs | Keep as low-cost, no-SRS-ID probes |
| Ajv schema validation | Keep as a pending owner decision (IF §3 #7) |
| IF-20 `/config` contract | Keep (test infrastructure) |

## 7. Open owner decisions
1. Second account (`TT_EMAIL_2`): unblocks FR-TKT-05, FR-EVT-07 (foreign id), API-06, API-11 and NFR-SEC-02.
2. `@axe-core/playwright` dev dependency (NFR-A11Y-01).
3. Ajv dev dependency (IF §3 #7).
