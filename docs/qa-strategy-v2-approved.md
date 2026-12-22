# QA Strategy — TicketTrail (v2)

| Field | Value |
|---|---|
| Version | v2 (after AI review round STRATEGY-R1) |
| Based on | docs/srs.md v1.2, docs/architecture.md, docs/adr/0001 |
| Author | QA Lead |
| AI reviewer | Claude Code (`/review-qa-strategy`) |
| Status | Approved for Class 2 test planning |

## 1. Objective
Give fast, reliable evidence that a registered user can sign in, find an event, book seats without
double booking, and manage or cancel their tickets — and that one user can never see or change another
user's data. Release decision: all P1 requirements pass, no open Critical/High defects.

## 2. Scope

**In scope (by SRS section)**

| SRS area | IDs | Why in scope |
|---|---|---|
| Registration | FR-REG-01..05 | Entry point for every new user |
| Login and session | FR-AUTH-01..06 | Gate to all features; security |
| Event listing | FR-EVT-01..05 | Pagination, search, slow loading |
| Seats | FR-SEAT-01..05 | Seat rules and conflicts = highest business risk |
| Booking | FR-BKG-01..04 | Money/ticket flow; double submit |
| My Tickets / cancel | FR-TKT-01..04 | Data isolation, seat release |
| API | API-01..09 | Token auth, contracts, error handling |
| Non-functional | NFR-PERF-02, NFR-SEC-01..03, NFR-A11Y-01..02, NFR-COMP-01, NFR-REL-01 | Measurable, testable on a public site |

**Out of scope:** payments, email delivery, admin/organiser tools, mobile apps, load/stress testing
(would abuse a shared public site), database-level checks (no DB access), NFR-PERF-01 p95 under load.

## 3. Test levels and types

| Level / type | What | Tool | Share of effort |
|---|---|---|---|
| API functional + contract | Auth, events, seats, bookings, cancel; status codes, required fields, schema | Playwright `request` | 35% |
| UI end-to-end | P1 journeys per user: login → event → seats → confirm → My Tickets → cancel | Playwright + POM | 30% |
| Security (functional) | No/bad/expired token, other user's booking (IDOR), password never returned | Playwright API tests | 10% |
| Exploratory | Charter per area (seats, booking dialogs, slow flows), 45 min each | Manual + session notes | 15% |
| Accessibility smoke | Login, events, seat map, booking dialog; keyboard-only flow | axe-core + manual | 5% |
| Cross-browser | P1 UI tests on Chromium, Firefox, WebKit | Playwright projects | 5% |

## 4. Risk-based priority (impact × likelihood)

| Feature | Impact | Likelihood | Priority | SRS IDs | Main risk |
|---|---|---|---|---|---|
| Booking + double submit | High | High | P1 | FR-BKG-01..04, API-05 | Two bookings or a lost booking from one click |
| Seat availability and conflicts | High | High | P1 | FR-SEAT-02..04, API-04 | Same seat sold twice; stale seat map |
| Data isolation (other user's ticket) | High | Medium | P1 | FR-TKT-04, API-07, NFR-SEC-02 | Privacy breach via URL/ID change |
| Login and token handling | High | Medium | P1 | FR-AUTH-01..05, API-01..02 | Locked-out users; unprotected endpoints |
| Cancellation frees seats | High | Medium | P1 | FR-TKT-02..03, API-06, NFR-REL-01 | Seats stuck as Booked/Held |
| Registration validation | Medium | Medium | P2 | FR-REG-01..05 | Weak passwords accepted; duplicate emails |
| Event list, pagination, search | Medium | Medium | P2 | FR-EVT-01..04, API-03 | Missing/duplicated events across pages |
| Slow-flow feedback | Medium | High | P2 | FR-EVT-04, NFR-PERF-02 | Users think the app froze; flaky tests |
| Accessibility basics | Medium | Medium | P2 | NFR-A11Y-01..02 | Unlabelled inputs; seat map not keyboard-usable |
| Past events, masking, cosmetics | Low | Low | P3 | FR-EVT-05, FR-AUTH-06 | Minor confusion |

**Rule:** P1 = automated (UI and/or API) + exploratory; P2 = automated where cheap, otherwise manual;
P3 = manual spot check.

## 5. Environments and test data

| Item | Decision |
|---|---|
| Environment | Public site https://www.qapracticelabs.com/tickets (shared, no DB access) |
| Accounts | Each tester's own registered account in `.env`; shared demo account never used in automation |
| Second account | One extra account (`TT_EMAIL_2`) only for data-isolation tests |
| Test data | Bookings created via API in setup, cancelled via API in teardown |
| Parallel runs | Each worker books a different event/seat range to avoid seat conflicts |
| Account expiry | Accounts are deleted after 30 days → re-register before each release cycle |
| Secrets | `.env` locally, GitHub Secrets in CI; never in prompts or Git |

## 6. Entry and exit criteria

**Entry**
- SRS v1.2 approved; open questions for P1 items answered or logged
- Site reachable; both test accounts can log in
- `src/api/endpoints.js` verified against the OpenAPI spec

**Exit (all must be true)**
- 100% of P1 requirements have at least one passing automated test (traceability matrix)
- ≥ 90% of P2 requirements tested (automated or manual)
- 0 open Critical or High defects; Medium defects have an owner and a decision
- Flaky rate < 2% over the last 5 full runs
- Full suite runs in < 15 minutes in CI
- axe-core: 0 critical violations on the 4 key pages

**Suspension:** stop and report if the site is down > 30 minutes or login fails for both accounts.

## 7. Defect management

| Severity | Definition | Example |
|---|---|---|
| Critical | Data loss, security breach, booking impossible | User B can cancel user A's ticket |
| High | P1 flow broken, no workaround | Confirm creates no ticket reference |
| Medium | P2 broken or P1 with workaround | Pagination skips one event |
| Low | Cosmetic or P3 | Typo in empty-state message |

Every report: SRS ID, steps, expected vs actual, environment, evidence (screenshot or Playwright trace).
Tracked as GitHub Issues with labels `severity:*` and `srs:<ID>`.

## 8. Metrics
- Requirement coverage: % of P1 / P2 IDs with passing tests
- Pass rate per run and per SRS area
- Defects by severity and area; defect leakage found in exploratory vs automated
- Flaky test count and rate (last 5 runs)
- Suite duration in CI

## 9. Tools
Playwright Test + JavaScript (UI + API), axe-core, GitHub + GitHub Actions, Playwright HTML report and
traces, Claude Code with `/architecture-designer`, `/test-strategy`, `/review-qa-strategy`.

## 10. Risks to testing

| Risk | Mitigation |
|---|---|
| Shared public site changes or slows down | Retry once in CI; no hard waits; report site issues separately |
| Seat conflicts between parallel tests | Different events/seat ranges per worker; API cleanup |
| AI-generated tests assert the wrong thing | Human review of every test; break the data once to confirm it fails |
| SRS differs from the real app | Log as "possible defect or SRS gap"; never weaken assertions to pass |
| Test accounts deleted after 30 days | Re-register; keep credentials only in `.env` / Secrets |

## 11. Changes from v1 (STRATEGY-R1 decisions)
| # | AI finding | Decision |
|---|---|---|
| 1 | No data-isolation tests planned | Accepted — added second account and P1 row |
| 2 | Double submit not covered | Accepted — booking row raised to P1/High likelihood |
| 3 | Exit criteria not measurable | Accepted — added numbers (flaky < 2%, < 15 min, 0 axe critical) |
| 4 | Validate bookings in the database | Rejected — no DB access; verify via API GET |
| 5 | Load test with 1,000 users | Rejected — out of scope; would abuse a shared public site |