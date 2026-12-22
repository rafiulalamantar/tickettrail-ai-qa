# TicketTrail AI-driven QA

Automated UI and API tests for **TicketTrail**, an event-booking practice app, traced to a numbered SRS.

- App: https://www.qapracticelabs.com/tickets
- API: `https://www.qapracticelabs.com/api/tickets` ([OpenAPI spec](https://www.qapracticelabs.com/api/tickets/openapi.json))
- Stack: Playwright Test + JavaScript (CommonJS), Page Object Model. See [ADR-0001](docs/adr/0001-playwright-javascript-pom.md).

**Flow:** SRS → system design → architecture + ADR → QA strategy (AI-reviewed) → test plan → UI + API tests → GitHub.

---

## Project architecture: from SRS to analysis

This section explains the whole project from scratch: **what each document is, why it exists, how one step feeds
the next, and what we have learned so far.** You don't need to read the other files first; each step links to
them when you want more detail.

### The big picture

The project is a chain. Each step reads the one before it, and everything traces back to a **requirement ID** in the SRS.

```mermaid
flowchart LR
    srs["1. SRS<br/>docs/srs.md<br/><i>what the app must do</i>"]
    sut["2. System under test<br/>docs/architecture.md<br/><i>how the app is built</i>"]
    design["3. Design<br/>docs/design/<br/><i>data and interfaces</i>"]
    adr["4. Test architecture<br/>docs/adr/0001<br/><i>how we test it</i>"]
    review1["5. Design review<br/>compliance-review.md<br/><i>does the design cover the SRS?</i>"]
    strategy["6. QA strategy<br/>docs/qa-strategy.md<br/><i>what to test first, when to stop</i>"]
    code["7. Tests<br/>src/ + tests/<br/><i>automated checks</i>"]
    analysis["8. Analysis<br/>results + SRS gaps<br/><i>what we learned</i>"]
    log[("AI review log<br/>docs/ai-review-log.md")]

    srs --> sut --> design --> adr --> review1 --> strategy --> code --> analysis
    analysis -. "possible defect or SRS gap" .-> srs
    review1 -.-> log
    strategy -.-> log
```

The dotted arrow back to the SRS matters. When the app and the SRS disagree, we don't silently pick one; we log a
**possible defect or SRS gap** and the project owner decides.

### Words you'll meet

| Term | Meaning here |
|---|---|
| **SRS** | Software Requirements Specification: the numbered list of what the app must do. The **source of truth**. |
| **Requirement ID** | `FR-*` = functional (e.g. `FR-AUTH-01` login), `API-*` = REST API, `NFR-*` = non-functional (speed, security, accessibility). |
| **P1 / P2 / P3** | Priority: P1 must work for release, P2 is important, P3 is nice to have. |
| **System under test** | TicketTrail itself: a web UI at `/tickets` that calls a REST API at `/api/tickets`. We can't see its database. |
| **ADR** | Architecture Decision Record: a short file recording one decision, the alternatives and the trade-offs. |
| **Page object** | A class holding the locators and actions for one screen, so tests read like user steps. |
| **Fixture** | Something Playwright prepares for each test (e.g. a ready-to-use API client). |
| **Bearer token** | The key the API returns at login; every protected request sends it as `Authorization: Bearer <token>`. |
| **storageState** | A saved browser session (here: the token in `localStorage`) so UI tests start already signed in. |
| **Sandbox** | Each account's private data (own events and bookings), with limits: 9 bookings, 6 own events. |
| **[verify]** | "Not confirmed yet": a guess that someone must check in the real app. |
| **SRS gap** | The app and the SRS disagree. The test keeps asserting the SRS and is marked `test.fail()`. |

---

### Step 1: The SRS: what the app must do

**File:** [docs/srs.md](docs/srs.md) (v1.2)

The SRS was rebuilt from the live app, its JavaScript and the OpenAPI spec. It lists:
- **Functional requirements** (§3): registration, login and session, events, seats, booking, My Tickets and cancellation.
- **API requirements** (§4): `API-01` register to `API-16` clear or bulk-cancel bookings.
- **Non-functional requirements** (§5): performance, security, accessibility, usability, browser support and reliability.
- **Open questions and known differences** (§6).

Every requirement has an ID, a priority and acceptance criteria, for example:

> `FR-AUTH-01` (P1): valid credentials → lands on `/tickets`, shows "Welcome back!", nav shows the account email.

**Rule:** nobody edits the SRS unless the project owner explicitly asks. Everything else adapts to it.

### Step 2: The system under test: how TicketTrail works

**File:** [docs/architecture.md](docs/architecture.md)

Before we can test the app, we have to understand it. This step reads the OpenAPI spec and maps it to SRS IDs.

```mermaid
flowchart LR
    user([User]) --> ui["Web UI<br/>/tickets<br/>(JavaScript in the browser)"]
    ui -->|"JSON + Bearer token"| api["REST API<br/>/api/tickets<br/>17 operations"]
    api --> db[("Database<br/>no test access")]
    tests["Our tests"] --> ui
    tests --> api
    style db stroke-dasharray: 5 5
```

What we learned, and why it shapes everything later:
- **Auth:** `POST /auth/login` returns a token. Every endpoint except register, login, `/health` and `/config` needs it.
- **The browser keeps the session** in `localStorage` (`tt_token`, `tt_user`, `tt_token_expires`), and protected pages redirect in JavaScript.
- **Seats are counted, not picked:** an event has `totalSeats` and `availableSeats`; you book a *quantity* (1–10). There is no seat map.
- **No database access:** every check goes through the UI or the API (e.g. read `availableSeats` after booking).
- **Sandbox limits:** 9 bookings (the oldest is silently replaced) and 6 own events (a 7th deletes the oldest *and its bookings*).
- **Gap analysis** (§8): requirements the API can't support, API features the SRS doesn't mention, and early SRS-vs-app differences.

### Step 3: Design: data and interfaces

**Files:** [docs/design/data-model.md](docs/design/data-model.md), [docs/design/interfaces.md](docs/design/interfaces.md)

- **Data model:** data-flow diagrams (who sends what to whom) and an entity diagram (User, Event, Booking). Entities that the API doesn't expose are marked *speculative (not tested)*.
- **Interfaces:** 24 numbered integration points (`IF-01` Register … `IF-24` OpenAPI document). Each lists its request, response, auth, error cases and SRS IDs, followed by the contract tests that check it.

This is where "what to check" becomes concrete. For example, `IF-08 Create booking` lists the reference format
`TKT-XXXXXX`, `totalPrice = price × quantity`, and "no seats changed after a failed booking".

### Step 4: Test architecture: how we test it

**File:** [docs/adr/0001-playwright-javascript-pom.md](docs/adr/0001-playwright-javascript-pom.md)

ADR-0001 compares Playwright (JavaScript or TypeScript), Cypress and WebdriverIO, and chooses **Playwright +
JavaScript + Page Object Model**. The main reason: one tool covers both UI and API tests, network stubbing, three
browsers and parallel browser contexts.

**How the code is layered:**

```mermaid
flowchart TB
    subgraph tests["tests/ (specs: one behaviour per test, SRS ID in every title)"]
        setup["setup/auth.setup.js<br/>one API login per run"]
        apiSpecs["api/*.spec.js"]
        uiSpecs["ui/**/*.spec.js"]
    end

    subgraph src["src/ (framework)"]
        fixtures["fixtures/test.js<br/>api, anonApi"]
        pages["pages/*<br/>page objects"]
        client["api/ApiClient.js"]
        endpoints["api/endpoints.js<br/>the only place for paths"]
        env["utils/env.js<br/>.env loader + demo-account guard"]
        data["data/factories.js"]
    end

    auth[("playwright/.auth/<br/>api-token.json, user.json<br/>(git-ignored)")]
    app["TicketTrail UI<br/>/tickets"]
    api["TicketTrail REST API<br/>/api/tickets"]

    setup --> client
    setup --> auth
    apiSpecs --> fixtures --> client
    uiSpecs --> pages
    uiSpecs --> fixtures
    fixtures -. reads token .-> auth
    uiSpecs -. storageState .-> auth
    apiSpecs -.-> data
    uiSpecs -.-> data
    client --> endpoints
    pages --> endpoints
    client --> env
    fixtures --> env
    pages --> app
    client --> api
    app --> api
```

| Layer | Responsibility | Rule |
|---|---|---|
| Specs (`tests/`) | Assertions only; one behaviour per test | Title: `"<SRS-ID> should <result> when <condition>"`, plus tags such as `@FR-AUTH-01 @P1 @ui` |
| Fixtures (`src/fixtures/test.js`) | Provide an authenticated `api` client and an anonymous `anonApi` client | Specs import `test` and `expect` from here |
| Page objects (`src/pages/`) | Locators and actions per screen | `getByRole` > `getByLabel` > `getByPlaceholder` > `getByTestId`; no assertions |
| API client (`src/api/ApiClient.js`) | HTTP calls; returns the raw response | Paths only from `endpoints.js` |
| Endpoints (`src/api/endpoints.js`) | API paths and UI routes | No hard-coded paths anywhere else |
| Env (`src/utils/env.js`) | Loads `.env` and fails fast | Never prints values; **refuses the shared demo account** |

**What happens when you run `npx playwright test`:**

```mermaid
sequenceDiagram
    participant R as Playwright runner
    participant S as setup project
    participant API as TicketTrail API
    participant F as playwright/.auth/
    participant T as api / ui-auth / ui-chromium
    R->>S: run first
    S->>API: POST /auth/login (once per run)
    API-->>S: token + user
    S->>F: save api-token.json + user.json (session in localStorage)
    S->>S: open /tickets with that session, check we are signed in
    R->>T: run the other projects in parallel
    T->>F: API tests read the token, UI tests load the session
    T->>API: test requests (UI tests through the browser)
```

| Project | Runs | Session |
|---|---|---|
| `setup` | `tests/setup/*.setup.js` | Logs in **once** through the API and saves the session |
| `api` | `tests/api/**` | Bearer token from `api-token.json` (traces off, so the token isn't recorded) |
| `ui-auth` | `tests/ui/auth/**` | Fresh browser; real UI login only where the test is about logging in |
| `ui-chromium` | all other `tests/ui/**` | Starts signed in (`storageState: user.json`) |

**Why it's built this way:**
- **One login per run:** the login API allows only **10 requests per window per email**. Repeated logins get 429 "Too many requests".
- **Clean data:** tests create bookings through the API and cancel them afterwards. Seat counts are only checked on events we own, because featured events are shared with every user. Tests that would push out other tests' data run alone (`@account-exclusive`).
- **No hard waits:** slow flows (refund check ≈ 4 s, chaos mode 2–7 s) use waits that watch the page (`await expect(locator).toBeVisible()`), never `waitForTimeout`.

### Step 5: Design review: does the design cover the SRS?

**Files:** [docs/design/compliance-review.md](docs/design/compliance-review.md), [docs/ai-review-log.md](docs/ai-review-log.md) (round **DESIGN-R1**)

An AI reviewer checked steps 2–4 against every P1 functional requirement, every API requirement and every NFR,
giving each one a status:
- **Compliant:** fully covered.
- **Partial:** partly covered.
- **Missing:** not covered.
- **Conflict:** the design or spec contradicts the SRS.

Result: 38 rows needed attention. The owner accepted fixes for 18 of them; for example, accessibility, performance and
HTTPS checks were missing and were added to the design. The other 20 were accepted as known issues: conflicts to
triage, or items blocked on unconfirmed behaviour or on a second test account.

**AI reviews only return findings. The owner decides what to apply, and every decision is logged.**

### Step 6: QA strategy: what to test first and when to stop

**Files:** [docs/qa-strategy.md](docs/qa-strategy.md), review round **STRATEGY-R2** in the [review log](docs/ai-review-log.md)

The strategy turns the design into a 2-week plan for 1–2 testers. It covers:
- scope by SRS section;
- test types with their share of effort (API 35%, UI 30%, security 10%, …);
- a **risk table**: impact × likelihood → P1/P2/P3. For example, double submit is P1 because the API has no protection against duplicate requests;
- test environment and data rules;
- **measurable entry and exit criteria**, e.g. "every P1 test passes 3 consecutive runs", "flaky rate < 2%".

A senior-QA-lead review (`/review-qa-strategy`) produced 10 findings, and the owner's decisions are in the log.

### Step 7: Tests: the automated checks

**Folders:** [src/](src/) and [tests/](tests/)

Each test name says which requirement it proves and what it expects:

```js
test('FR-AUTH-01 should land on /tickets with "Welcome back!" and show the account email when credentials are valid',
  { tag: ['@FR-AUTH-01', '@P1', '@ui'] }, async ({ page }) => { /* … */ });
```

How to read that: **`FR-AUTH-01`** is the SRS ID; **should land on /tickets…** is the expected result; **when
credentials are valid** is the condition. The tags let you run, for example, every P1 test (`--grep @P1`).

What exists today:

| Spec | Tests | Covers |
|---|---|---|
| `tests/api/auth.spec.js` | 13 | API-01 register, API-02 login, API-03 token required (missing or malformed token → 401) |
| `tests/ui/auth/login.spec.js` | 7 | FR-AUTH-01 login, 02 generic error message, 03 validation before sending, 04 logout and Back |

### Step 8: Analysis: what we learned

**Results (22 Dec 2026, own account):** 20 tests, **19 passed, 1 skipped**. The suite passed **3 consecutive runs**,
spaced to respect the login rate limit.

**Differences found between the SRS and the live app.** Each is logged as a possible defect or SRS gap; neither side is
picked automatically.

| # | What we found | SRS IDs | How the tests handle it |
|---|---|---|---|
| 1 | Wrong password shows "Invalid credentials", but an unknown email shows "No account found for this email…". This reveals which accounts exist. | FR-AUTH-02, NFR-SEC-04 | Test asserts the SRS and is marked `test.fail()` (expected failure) |
| 2 | The API accepts 6-character passwords; the UI requires 8+ with an uppercase letter, a number and a symbol | FR-REG-04, API-01 | Logged; UI and API tested separately |
| 3 | The app saves `tt_token_expires` but its JavaScript never reads it, so the 24-hour client expiry may never apply [verify] | FR-AUTH-06 | Logged; test planned |
| 4 | Validation errors **do** include `details[]` (the OpenAPI spec leaves it out, so the spec is incomplete, not the API) | API-01, API-08 | Tests assert `details[]` |
| 5 | Login is limited to 10 requests per window | API-15, NFR-SEC-05 | One login per run; logout tests reuse the saved session |
| 6 | The same user id is `user.id` at login but `user.userId` from `/auth/me` | API-02, API-03 | Logged |
| 7 | A manual check reported "incorrect email" for a wrong password; the app's code and live API show "Invalid credentials" instead | FR-AUTH-02 | A test checks that the message names no field (it passes) |

**Coverage so far:** **7 of 33** P1 functional and API IDs have automated tests (FR-AUTH-01..04, API-01..03), about 21%.

**Blocked, waiting for an owner decision:**
- A second account for data-isolation tests (FR-TKT-05, API-11, NFR-SEC-02).
- Permission to create throwaway accounts (API-01 "201 for a new email", FR-REG-01).
- The `@axe-core/playwright` dependency for accessibility scans (NFR-A11Y-01).

**Next:** events and seats (FR-EVT, FR-SEAT), booking and double submit (FR-BKG), My Tickets and cancellation
(FR-TKT), then the NFR checks in the strategy, and finally the CI workflow (see [CI](#ci-github-actions)).

### How it all connects: one requirement, end to end

Follow `FR-AUTH-02` through the whole chain:

1. **SRS** (`docs/srs.md` §3.2): wrong password and unknown email must show the **same** message.
2. **System under test** (`architecture.md` §8.3, D1–D3): the API returns 400 for a wrong password but 404 "User not found" for an unknown email.
3. **Design** (`interfaces.md` IF-02): "Enumeration: same status and message … expected to fail. Possible defect or SRS gap."
4. **Design review** (`compliance-review.md`): status **Conflict**, decision "accept as is: triage item".
5. **Strategy** (`qa-strategy.md` §4): Login rated High impact × High likelihood → **P1**.
6. **Test** (`login.spec.js`): asserts the SRS, marked `test.fail()` with an `srs-gap` annotation.
7. **Analysis** (above, finding #1): reported to the owner, who decides: fix the app, or change the SRS.

---

## Getting started

**Prerequisites:** Node.js LTS and a TicketTrail account **of your own** (register at https://www.qapracticelabs.com/tickets/register).

```bash
npm ci
npx playwright install chromium     # or: npx playwright install (all browsers)
cp .env.example .env                # then fill in your own account
```

`.env`:
```
BASE_URL=https://www.qapracticelabs.com
TT_EMAIL=<your own account email>
TT_PASSWORD=<your own account password>
```

- Never use the shared demo account (`demo@practice.test`); `src/utils/env.js` stops the run if it is set.
- `.env` and `playwright/.auth/` are git-ignored. Never commit, print or paste credentials or tokens.
- Accounts are deleted **30 days** after registration. If setup fails with "User not found", register again and update `.env`.

## Running the tests

| Command | What it does |
|---|---|
| `npm test` (`npx playwright test`) | All projects (setup runs first automatically) |
| `npm run test:api` | API tests only |
| `npm run test:ui` | UI tests only (`ui-auth` + `ui-chromium`) |
| `npx playwright test tests/ui/auth/login.spec.js` | One file |
| `npx playwright test --grep @FR-AUTH-01` | Tests for one SRS ID |
| `npx playwright test --grep @P1` | All P1 tests |
| `npx playwright test --headed --project=ui-auth` | Watch the browser |
| `npm run report` (`npx playwright show-report`) | Open the last HTML report |
| `npx playwright show-trace test-results/<test>/trace.zip` | Debug a failed UI test |

**Stability check (definition of done: 3 passing runs in a row).** Run the full suite 3 times, spaced past the login rate-limit window (about 70 s worked on 22 Dec 2026). Avoid `--repeat-each=3` on tests that log in: it sends about 20 logins in under a minute and hits 429. Tests that don't log in can use `--repeat-each=3`.

**Reading results:**
- A ✘ that Playwright counts as **passed** is an expected failure (`test.fail()`): a known SRS gap, see its `srs-gap` annotation.
- A **skipped** test is `test.fixme`: blocked on an owner decision, see its `blocked` annotation.

### Current status (22 Dec 2026)

20 tests: **19 passed, 1 skipped**. The suite passed 3 consecutive spaced runs.

| Spec | Tests | Notes |
|---|---|---|
| `tests/api/auth.spec.js` | API-01 ×3, API-02 ×4, API-03 ×6 | API-01 "201 for a new email" is skipped: it would create a new account each run (needs approval) |
| `tests/ui/auth/login.spec.js` | FR-AUTH-01, 02 ×2, 03 ×2, 04 ×2 | FR-AUTH-02 "same message" is an expected failure: wrong password shows "Invalid credentials", unknown email shows "No account found…" |

## CI (GitHub Actions)

`.github/workflows/playwright.yml` runs `npx playwright test` on pushes and pull requests to `main`.

**[verify] Not yet updated for this suite.** Before it can pass, it needs:
1. Repository secrets `TT_EMAIL` and `TT_PASSWORD`, and a repository variable `BASE_URL` (*Settings → Secrets and variables → Actions*).
2. An `env:` block in the job that maps those values.
3. A Chromium-only browser install.
4. A `concurrency` group so only one run uses the shared account at a time.

See the CI decision in [ADR-0001](docs/adr/0001-playwright-javascript-pom.md).

## Writing a new test

1. Find the SRS ID in [docs/srs.md](docs/srs.md); the title must start with it.
2. Use page objects and `ApiClient`; add new paths to `src/api/endpoints.js` only.
3. Use web-first assertions only (`await expect(locator).toBeVisible()`, `expect.poll`). **Never** use `waitForTimeout`.
4. Create data through the API and cancel your bookings after the test (`afterEach` / fixture teardown).
5. Mark anything unconfirmed (selectors, endpoints, behaviour) with `[verify]`.
6. Run it 3 times (see the stability check above) before calling it done.

## Documentation

| File | Content |
|---|---|
| [docs/srs.md](docs/srs.md) | Requirements (`FR-*`, `API-*`, `NFR-*`): source of truth |
| [docs/architecture.md](docs/architecture.md) | System under test: endpoints, auth, flows, test seams, risks, gap analysis |
| [docs/design/](docs/design/) | Data model, interfaces, design compliance review |
| [docs/adr/](docs/adr/) | Architecture decision records |
| [docs/qa-strategy.md](docs/qa-strategy.md) | QA strategy (scope, risk priorities, entry/exit criteria) |
| [docs/ai-review-log.md](docs/ai-review-log.md) | AI review findings and the owner's decisions |
| [docs/traceability.md](docs/traceability.md) | Requirement ↔ test mapping |
| [CLAUDE.md](CLAUDE.md) | Rules for working on this repo with Claude Code |
