# ADR-0001: Use Playwright with JavaScript (CommonJS) and the Page Object Model for UI and API tests

## Status
Accepted (22 Dec 2026). Amended 22 Dec 2026 by review round DESIGN-R1 (additive only: `ui-mobile` project,
accessibility rules for the UI layer, proposed axe dependency; see `docs/ai-review-log.md`).

## Context
TicketTrail needs automated UI and API tests that trace to `docs/srs.md` (`FR-*`, `API-*`, `NFR-*`). It runs on a
public practice site: https://www.qapracticelabs.com/tickets for the UI and `/api/tickets` for the REST API
(`docs/architecture.md` §1). Tests have **no database access**, so every state check goes through the API or the UI.

The SRS asks the tool to support:
- REST API tests with bearer auth (API-01..16) and UI tests of the same flows (FR-*), ideally sharing one auth and data layer.
- Three browsers at 1280×720 (NFR-COMP-01) and a 375×667 viewport (NFR-COMP-02).
- Parallel booking requests to prove no overselling (NFR-REL-02).
- Forced API failures and delays for error and rollback states (FR-EVT-06, FR-TKT-04, NFR-PERF-03).
- A request header for chaos mode, `X-Chaos-Mode: 1` (NFR-REL-03).
- Two isolated user contexts in one test for data isolation (API-11, FR-TKT-05).
- Slow flows (refund check ≈4 s, chaos latency) handled without hard waits (CLAUDE.md).

Constraints:
- CLAUDE.md sets the stack: Playwright with JavaScript in CommonJS, page objects in `src/pages/`, the API client in
  `src/api/ApiClient.js`, and endpoint paths only in `src/api/endpoints.js`.
- There is one personal account from `.env` (`BASE_URL`, `TT_EMAIL`, `TT_PASSWORD`), never the shared demo account.
  Secrets are never logged or committed.
- Sandbox caps: 9 bookings per account, where the oldest is silently replaced. 6 own events, where a 7th deletes the
  oldest **and its bookings**. Featured events are shared by all users (`docs/architecture.md` §7 R1–R3).
- The UI keeps its session client-side in `localStorage` (`tt_token`, `tt_token_expires`) **[verify key names and
  expiry format]**. Login is rate-limited (429, API-15). Accounts are deleted 30 days after registration.
- The team is learning, so a single tool and no build step keep the cost low.

## Decision
Use **Playwright Test with JavaScript (CommonJS)** as the single runner for UI and API tests, with the **Page Object
Model**.

- **UI layer:** one page object per screen in `src/pages/` (`LoginPage`, `RegisterPage`, `EventsPage`,
  `EventDetailsPage`, `MyTicketsPage`, `BookingDetailsPage`). Shared widgets live in `src/pages/components/`
  (`ConfirmDialog`, `Toast`, `Pagination`, `FilterBar`). Locator priority is `getByRole` > `getByLabel` >
  `getByPlaceholder` > `getByTestId`. Page objects expose actions and locators. Assertions stay in the specs.
  Accessibility rules (NFR-A11Y-03/04): every input must be reachable with `getByLabel`, and validation errors are
  checked for a link to their field (`aria-describedby` or `aria-live`) **[verify which]**. `ConfirmDialog` checks
  that focus moves into the dialog, that Esc closes it, and that focus returns to the trigger.
- **API layer:** `src/api/ApiClient.js` wraps Playwright's `APIRequestContext`. It takes every path from
  `src/api/endpoints.js`.
- **Fixtures:** `src/fixtures/test.js` extends `@playwright/test` with:
  - `api`: worker-scoped, authenticated with the stored token.
  - `ownEvent`: worker-scoped, an own event created through the API and deleted at worker teardown, so workers never
    share seats.
  - `bookingFactory`: test-scoped, records each booking and cancels it through the API after each test.
- **Auth:** a `setup` project logs in through the API **once per run**. It writes `playwright/.auth/api-token.json`
  for API tests and a storageState `playwright/.auth/user.json` with the token in localStorage for UI tests. Both
  files are git-ignored. Login and register tests are the only ones that log in through the UI. Fallback: if injecting
  the token doesn't authenticate the UI **[verify]**, setup does one UI login and saves its storageState.
- **Projects:**
  - Every run: `setup`, `api`, `ui-chromium` (with storageState) and `ui-auth` (fresh context, no storageState).
  - Nightly: `ui-firefox` and `ui-webkit` for `@P1` tests, `ui-mobile` (Chromium at 375×667, the `@P1` booking flow
    through the mobile Book button, NFR-COMP-02), plus `chaos`.
- **Data cleanup:** tests that would evict other workers' data are tagged `@account-exclusive` and run with
  `--workers=1`. This covers the cap tests (FR-BKG-05, the 7th event in API-13) and clear all (FR-TKT-09).
- **Waiting:** web-first assertions, `expect.poll`, `waitForResponse`, `toPass` and `page.route`.
  `waitForTimeout` is never used.
- **Traceability:** each test title starts with its SRS ID, in the form `"<SRS-ID> should <result> when <condition>"`.
  Tests also carry tags (`@FR-BKG-02`, `@P1`, `@ui` or `@api`). For a known gap, the test asserts the SRS and is
  marked `test.fail()` with an `srs-gap` annotation. It is reported as a "possible defect or SRS gap", and neither
  side is picked silently.
- **CI:** GitHub Actions with `TT_EMAIL` and `TT_PASSWORD` as repository secrets and `BASE_URL` as a repository
  variable. A `concurrency` group allows one run at a time on the shared account. Fork pull requests don't run the
  end-to-end jobs.

## Consequences

### Positive
- One tool and one language for UI and API. The token, data factories and cleanup are shared, so UI tests set up and
  verify state through the API quickly.
- Built-in setup projects, storageState and fixtures map directly to the auth and data strategy, with no third-party
  plugins.
- Auto-waiting, `expect.poll` and `page.route` cover slow flows and forced failures without hard waits.
- Chromium, Firefox and WebKit run from one config (NFR-COMP-01). Separate browser contexts make two-user isolation
  tests possible.
- No build step. The setup matches CLAUDE.md and the course material.

### Negative
- No static types: a typo in a page-object method or an API payload field only shows up at runtime. Mitigations are
  JSDoc and a small, focused API per page object.
- Without discipline, POM classes can grow into "god pages". Shared widgets go into `components/` to prevent this.
- A single account plus the sandbox caps limit parallel runs (`workers: 2` on CI, plus a separate serial step).
  This makes the suite slower than full parallelism.
- Traces and HTML reports can contain the bearer token. Report artifacts need short retention and a private repo,
  and traces are off for the `api` project.

### Neutral
- `playwright.config.js` is currently the ESM scaffold. It has to be rewritten in CommonJS, with dotenv and
  `baseURL` from `BASE_URL`, before the first real test.
- Moving to TypeScript later is cheap because the Playwright API is the same. It would need a new ADR that supersedes
  this one.
- Isolation tests (API-11, FR-TKT-05) need a second account. They stay `test.fixme` until the project owner approves
  extra credentials, which would change the CLAUDE.md credentials rule.
- Accessibility scans (NFR-A11Y-01) would use `@axe-core/playwright`. It is **proposed, not installed**, until the
  project owner approves the new dev dependency (`docs/architecture.md` §9).

## Alternatives Considered

**Playwright + TypeScript + POM**
- Considered: the same runner benefits, plus types generated from the OpenAPI schema and IDE safety.
- Rejected: CLAUDE.md requires JavaScript in CommonJS. A tsconfig and type upkeep add cost the project doesn't need yet.

**Cypress + JavaScript (`cy.request` for the API)**
- Considered: a strong interactive runner, time-travel debugging and a large community.
- Rejected:
  - Multi-context support is weaker, and the isolation tests need two users.
  - WebKit support is experimental.
  - Parallel runs need Cypress Cloud or a third-party tool.
  - The chained async style makes parallel `Promise.all` booking tests (NFR-REL-02) awkward.

**WebdriverIO + Mocha, with Supertest or Axios for the API**
- Considered: standards-based WebDriver, with a path to real devices through Appium.
- Rejected:
  - It needs two tools, with separate auth and data handling for UI and API.
  - Setup is heavier, and waits are less reliable than Playwright's auto-waiting.
  - There is no built-in network routing for FR-EVT-06 and FR-TKT-04.

## References
- `docs/srs.md`: FR-*, API-*, NFR-COMP-01, NFR-REL-02/03, NFR-PERF-03, §2 constraints
- `docs/architecture.md`: §4 Authentication, §6 Test seams, §7 Testability risks
- `CLAUDE.md`: tech stack, coding rules, definition of done
- Playwright docs: Authentication (setup projects, storageState), Fixtures, Test tags and annotations, `APIRequestContext`
