# Prompts used in this session (22 Dec 2026)

These are the prompts from the Claude Code session, verbatim and in order. Shell commands run with `!` and answers
to multiple-choice questions are listed in short notes; their output is not repeated. No credentials appear here.
The earlier system-design prompt is in `prompts/02-system-design.md`.

---

## 1. Architecture: first attempt

```
/architecture-designer
```
Note: no arguments; interrupted by the user before any file was written.

## 2. Architecture: test automation plan and ADR

```
/architecture-designer Read CLAUDE.md, docs/srs.md and docs/architecture.md.
Plan the test automation architecture. Do not write code yet.
1. Folder structure (tree)
2. Auth strategy: token via API once (setup project), reused by API tests;
   UI login only in login tests, storageState for other UI tests
3. Test data: create bookings via API, cancel them in teardown;
   avoid seat conflicts between parallel workers
4. Handling slow async flows, dialogs and pagination without hard waits
5. Traceability: how each test references an SRS ID
6. At least 3 framework options with pros/cons and a recommendation
7. GitHub Actions outline (secrets for TT_EMAIL / TT_PASSWORD)
8. Top 5 risks of this plan and mitigations
Then write docs/adr/0001-playwright-javascript-pom.md (status: Accepted).
```
Result: plan approved; `docs/adr/0001-playwright-javascript-pom.md` written.

## 3. Design review: compliance matrix

```
Act as a design reviewer. Check docs/architecture.md, docs/design/data-model.md,
docs/design/interfaces.md and docs/adr/ against docs/srs.md.
Return a compliance matrix:
SRS ID | Covered by (design element) | Status (Compliant / Partial / Missing / Conflict) |
Evidence | Action
Cover every P1 functional, API and non-functional requirement.
Then list design elements that no requirement asks for (gold plating).
Do NOT edit any file.
```

## 4. Design review: decisions, log and fixes

```
My decisions: <ID> fix design: <how>, <ID> accept as is: <reason>, ...
1. Save the matrix with my decisions as docs/design/compliance-review.md
2. Log every Partial, Missing or Conflict row in docs/ai-review-log.md
   as Round "DESIGN-R1"
3. Apply only the design fixes I accepted, and show me the diff
```
Note: the placeholders were not filled in; Claude proposed defaults.

## 5. Accepting the proposed defaults

```
defaults OK
```
Result: `docs/design/compliance-review.md` and `docs/ai-review-log.md` (DESIGN-R1) created; architecture, data model,
interfaces and ADR-0001 updated.

## 6. Implementation: framework, page objects and first tests

```
Implement the approved plan:
- auth setup project that logs in via API and saves the token / storageState
- src/api/ApiClient.js (login, listEvents, getSeats, createBooking, cancelBooking)
- page objects: LoginPage, EventsPage, EventDetailsPage, MyTicketsPage
- tests/ui/auth/login.spec.js: FR-AUTH-01, 02, 03, 04
- tests/api/auth.spec.js: API-01, API-02 (no token, bad token)
Use // @ts-check + JSDoc. Every test title starts with its SRS ID.
Run npx playwright test and report.
If a test fails, check the real app. Never weaken an assertion just to
make it pass - report SRS vs app differences instead.
```
Note: stopped because `.env` held the shared demo account.

## 7–14. Fixing the test account in `.env`

```
.env file is updated now. Please go with implementation
```
```
yes, start
```
Note: Claude wrote the code while `.env` still held the demo account; tests that need an account were blocked by the
guard in `src/utils/env.js`.
```
.env updated with my own account, run the suite
```
Note: the user then ran a `sed` command to set `TT_EMAIL`, and a `node -e` check of `.env` (twice).
```
.env fixed, run the suite
```
```
done
```
```
option 1, I'll register a new account
```

## 15. Running the suite on the new account

```
.env updated with new account, run the suite
```
Result: 19 passed, 1 skipped. The suite passed 3 spaced runs in a row (the login rate limit is 10 per window).

## 16. QA strategy v1

```
Using CLAUDE.md, docs/srs.md, docs/architecture.md and docs/adr/,
write docs/qa-strategy.md v1:
Objective, Scope in/out (by SRS section), Test levels and types with tool and % share,
Risk-based priority table: feature | impact | likelihood | P1-P3 | SRS IDs
(registration, login, events/pagination, seat map and seat checks, booking,
double submit, My Tickets, cancellation, data isolation, API auth),
Environments and test data, measurable Entry/Exit criteria, Defect management,
Metrics, Tools, Risks to testing.
Constraints: 2 weeks, 1-2 testers, own sandbox account, no DB access,
intentionally slow flows. Specific to TicketTrail. Max 2 pages.
```
Note: the user chose "Back up v2, then write v1", so the approved v2 was kept as `docs/qa-strategy-v2-approved.md`.

## 17. QA strategy review

```
/review-qa-strategy Act as a senior QA lead reviewing a junior engineer's QA strategy.
Review docs/qa-strategy.md against docs/srs.md and docs/architecture.md.
Return only: # | Section | Finding | Severity | Suggested fix | SRS ID
Check: P1 SRS requirements with no planned coverage, seat conflicts and
double booking, negative/boundary/security tests (no token, expired token,
other user's booking), accessibility (NFR-A11Y), flakiness from slow flows,
exit criteria that can't be measured, anything impossible without DB access.
Max 10 findings, highest severity first. Do NOT edit any file.
```

## 18. Applying review findings

```
Apply findings 1, 4, 5 and 6 and log as STRATEGY-R2
```
Result: `docs/qa-strategy.md` is now v1.1; STRATEGY-R2 logged in `docs/ai-review-log.md`.

## 19. Strategy v2, commit and README

```
My decisions on your findings:
#1 Accepted, #2 Rejected: <reason>, #3 Accepted with change: <change>, ...
1. Add each finding to docs/ai-review-log.md:
   # | Round | Document | Finding | Severity | Decision | Reason
2. Update docs/qa-strategy.md to v2 with ONLY the accepted changes
3. Show me the diff, then commit: "docs: QA strategy v2 after AI review"
4. Add a README section on how to run the tests; make sure .env is not tracked
```
Note: the placeholders were not filled in, and the folder is not a git repository. Waiting for decisions, approval
for `git init`, and the v2 naming choice.

## 20. This file

```
write all prompt in prompt.md file
```
