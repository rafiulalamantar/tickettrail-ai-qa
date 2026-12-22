# QA Strategy: TicketTrail (v1)

v1, 22 Dec 2026. Based on `docs/srs.md` v1.2, `docs/architecture.md`, ADR-0001 and CLAUDE.md. Status: draft for AI
review. The previously approved v2 is kept as `docs/qa-strategy-v2-approved.md`.

## 1. Objective
In **2 weeks with 1–2 testers**, show with SRS-traced tests that a user can register, sign in, find an event, book
1–10 tickets without overselling, and see or cancel only their own bookings. Every SRS-vs-app difference is logged
as a **possible defect or SRS gap**.

Week 1: API suite and P1 UI journeys. Week 2: P2, NFR checks, exploratory testing, stability runs and the exit report.

## 2. Scope
**In:**
- §3.1 Registration: FR-REG-01..08
- §3.2 Login and session: FR-AUTH-01..09
- §3.3 Events: FR-EVT-01..08
- §3.4 Seats: FR-SEAT-01..06. Seats are **counted, not selectable**, and there is no seat map. Seat checks cover availability, quantity limits and oversell.
- §3.5 Booking: FR-BKG-01..06
- §3.6 My Tickets and cancellation: FR-TKT-01..09
- §4 API: API-01..16
- §5 NFR: SEC-01..05, REL-01..03, A11Y-01..04, USE-01..02, COMP-01..02, PERF-02..03. PERF-01 is measured, informational only.

**Out:**
- SRS §1 exclusions: payments, email, referrals, plan upgrade, mobile apps.
- Load and stress testing on a shared public site.
- Database checks (no access; state is read through the API).
- Own-event management, used only as a test-data helper (API-13).
- Server-side token expiry (NFR-SEC-06), while its lifetime is unknown.

## 3. Test levels and types
| Level / type | Focus | Tool | Share |
|---|---|---|---|
| API functional and contract | Codes, bodies, `details[]`, filters, pagination, seat counts | Playwright `request` + `ApiClient` | 35% |
| UI end-to-end | Login → event → book → My Tickets → cancel; dialogs, toasts, slow flows | Playwright + page objects | 30% |
| Security (functional) | 401 set, isolation (404 not 403), enumeration, HTTPS | Playwright API tests | 10% |
| NFR checks | axe, keyboard flow, busy indicator ≤ 0.5 s, 3 s page budget | Playwright (+ axe, pending approval) | 10% |
| Exploratory | 45-minute charters: double submit, cancel rollback, refund, chaos | Manual + notes | 10% |
| Cross-browser, mobile, chaos | P1 on Firefox/WebKit, 375×667, `X-Chaos-Mode` (nightly) | Playwright projects | 5% |

## 4. Risk-based priority
Priority = impact × likelihood, never lower than the SRS priority.
- P1: automated plus exploratory.
- P2: automated where cheap.
- P3: spot check.

| Feature | Impact | Likelihood | Priority | SRS IDs | Evidence |
|---|---|---|---|---|---|
| Registration | Medium | High | P1 | FR-REG-01..07, API-01 | API accepts 6-character passwords, the UI requires 8+ with rules |
| Login | High | High | P1 | FR-AUTH-01..05, API-02, API-15, NFR-SEC-04 | Unknown email → "No account found" (enumeration); 10 logins per window |
| Events and pagination | Medium | Medium | P2 (EVT-01/07 P1) | FR-EVT-01..08, API-04, API-05 | UI 9 per page vs API 10; past-event rule unknown |
| Seat map and seat checks | High | High | P1 | FR-SEAT-01..06, API-06, NFR-REL-02 | No seat resource: oversell only visible through counts |
| Booking | High | Medium | P1 | FR-BKG-01, 02, 05, 06, API-07, API-08 | 9-booking cap silently drops the oldest |
| Double submit | High | High | P1 | FR-BKG-04 | No idempotency key; the guard is UI-only |
| My Tickets | Medium | Medium | P1 | FR-TKT-01, 06, API-09 | UI 5 per page |
| Cancellation | High | Medium | P1 | FR-TKT-02..04, 07, API-10, NFR-REL-01 | Repeat-cancel code and seat release unknown |
| Data isolation | High | Medium | P1 | FR-TKT-05, API-11, NFR-SEC-02 | **Blocked:** needs an approved second account |
| API auth | High | Medium | P1 | API-01..03, API-14, NFR-SEC-01 | Token required on all but 4 endpoints; `/health` exposes `dbStatus` |

## 5. Environments and test data
- **Environment:** the public site `/tickets` and API `/api/tickets`, on Chrome desktop at 1280×720.
- **Accounts:** each tester's own account in `.env`, and in GitHub Secrets for CI. The demo account is blocked by `src/utils/env.js`. A second account is pending approval.
- **Session:** one API login per run (setup project). The token and storageState are kept in git-ignored `playwright/.auth/`.
- **Data:** bookings are created through the API and cancelled after each test. Each worker owns one event for seat assertions; featured events are never used for those. Limits are read from `GET /config`. Cap tests are tagged `@account-exclusive` and run serially, with `workers: 2` in CI.
- **Slow flows:** refund ≈ 4 s, chaos 2–7 s. Web-first waits only, each ≤ 15 s; never `waitForTimeout`.
- **Expiry:** accounts are deleted after 30 days (the current one expires about 21 Jan 2027). Re-register each cycle.

## 6. Entry and exit criteria
**Entry:**
- SRS v1.2 is the baseline.
- `GET /health` returns 200.
- The setup project logs in with the tester's own account.
- `npx playwright test --list` loads every spec.

**Exit (all must be true):**
1. 100% of P1 IDs have ≥ 1 executed automated test, or are listed as blocked with an owner decision.
2. All P1 tests pass, except known gaps marked `test.fail()` with a linked issue.
3. Every P1 test passes 3 consecutive full runs, spaced to respect the login rate limit.
4. ≥ 80% of P2 IDs are covered.
5. 0 open Critical or High defects.
6. Flaky rate < 2% over the last 5 CI runs.
7. The CI suite takes < 15 minutes.
8. axe reports 0 critical or serious violations on the 5 key pages (if axe is approved).

**Suspend testing if:** the site is down for more than 30 minutes, setup login fails, or 429 persists past one window.

## 7. Defect management
| Severity | Definition | Example |
|---|---|---|
| Critical | Breach, oversell, booking impossible | User B reads user A's booking |
| High | P1 broken, no workaround | 201 without a `TKT-` reference |
| Medium | P2 broken, or P1 with a workaround | My Tickets skips a booking |
| Low | Cosmetic or P3 | ৳ without a thousands separator |

- Defects are GitHub Issues labelled `severity:*`, `srs:<ID>` and, where the SRS and the app disagree, `srs-gap`.
- Each issue includes steps, expected vs actual, and a trace or screenshot. Secrets are never included.
- The owner decides each `srs-gap` (fix the app or change the SRS). The test stays `test.fail()` until then.

## 8. Metrics
- P1 / P2 requirement coverage.
- Pass rate per run and per SRS area.
- Open defects by severity, and the `srs-gap` count.
- Flaky rate over 5 runs.
- CI duration.
- Blocked IDs and how long each has been blocked.

## 9. Tools
- Playwright Test 1.66 with JavaScript (CommonJS), page objects and `ApiClient` (ADR-0001).
- GitHub Actions with `TT_EMAIL` and `TT_PASSWORD` secrets.
- Playwright HTML report and traces.
- `@axe-core/playwright` (proposed).
- Claude Code skills and the `qa-strategy-reviewer` agent, with decisions logged in `docs/ai-review-log.md`.

## 10. Risks to testing
| Risk | Mitigation |
|---|---|
| Login rate limit (10 per window per email) | One login per run; logout tests reuse the session; stability runs spaced past the window |
| Account caps (9 bookings, 6 events) shared by workers and runs | Worker-owned events, cleanup after each test, serial `@account-exclusive` tests, one CI run at a time |
| Slow and chaos flows cause flaky waits | Web-first assertions, `expect.poll`, nightly chaos run |
| No second account, so isolation is untested | Escalate on day 1; report as blocked, never as passed |
| `[verify]` behaviour and SRS gaps | Assert the SRS and log the difference; never weaken an assertion |
| Secrets in traces or reports | Git-ignored `.env` and `.auth/`, API traces off, short artifact retention |
| / P1 first; P2 only after the P1 exit criteria are met |
