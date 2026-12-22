# TicketTrail AI-driven QA

Automated UI and API tests for **TicketTrail**, an event-booking practice app, traced to a numbered SRS.

- App: https://www.qapracticelabs.com/tickets
- API: `https://www.qapracticelabs.com/api/tickets` ([OpenAPI spec](https://www.qapracticelabs.com/api/tickets/openapi.json))
- Stack: Playwright Test + JavaScript (CommonJS), Page Object Model. See [ADR-0001](docs/adr/0001-playwright-javascript-pom.md).

**Flow:** SRS → system design → architecture + ADR → QA strategy (AI-reviewed) → test plan → UI + API tests → GitHub.

---

## Project architecture

### Layers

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
    client --> endpoints
    pages --> endpoints
    client --> env
    fixtures --> env
    apiSpecs -.-> data
    uiSpecs -.-> data
    pages --> app
    client --> api
    app --> api
```

| Layer | Responsibility | Rule |
|---|---|---|
| Specs (`tests/`) | Assertions only; one behaviour per test | Title: `"<SRS-ID> should <result> when <condition>"`, plus tags such as `@FR-AUTH-01 @P1 @ui` |
| Fixtures (`src/fixtures/test.js`) | Provide an authenticated `api` client and an anonymous `anonApi` client | Specs import `test` and `expect` from here |
| Page objects (`src/pages/`) | Locators and actions per screen | Locators: `getByRole` > `getByLabel` > `getByPlaceholder` > `getByTestId`; no assertions |
| API client (`src/api/ApiClient.js`) | HTTP calls; returns the raw `APIResponse` | Paths only from `endpoints.js` |
| Endpoints (`src/api/endpoints.js`) | API paths and UI routes | No hard-coded paths anywhere else |
| Env (`src/utils/env.js`) | Loads `.env` and fails fast | Never prints values; **refuses the shared demo account** |

### Folder structure

```
tickettrail-ai-qa/
├── .github/workflows/playwright.yml   # CI
├── docs/                              # SRS, design, architecture, ADRs, QA strategy, review log
├── prompts/  prompt.md                # prompts used with Claude Code
├── src/
│   ├── api/        ApiClient.js, endpoints.js
│   ├── data/       factories.js
│   ├── fixtures/   test.js
│   ├── pages/      LoginPage, EventsPage, EventDetailsPage, MyTicketsPage
│   └── utils/      env.js
├── tests/
│   ├── setup/      auth.setup.js
│   ├── api/        auth.spec.js
│   └── ui/auth/    login.spec.js
├── playwright.config.js
├── .env.example                       # template; copy to .env (git-ignored)
└── CLAUDE.md                          # project rules for Claude Code
```

### Playwright projects

| Project | Runs | Session | Depends on |
|---|---|---|---|
| `setup` | `tests/setup/*.setup.js` | Logs in **once** through the API; writes the token and a browser session to `playwright/.auth/` | — |
| `api` | `tests/api/**` | Bearer token from `api-token.json` (traces off, so the token isn't recorded) | `setup` |
| `ui-auth` | `tests/ui/auth/**` | Fresh browser; real UI login only where the test is about logging in | `setup` |
| `ui-chromium` | all other `tests/ui/**` | Starts signed in (`storageState: user.json`) | `setup` |

### Design decisions that shape the tests

- **One login per run:** the login API allows **10 requests per window per email** (`x-ratelimit-limit: 10`). Repeated UI logins cause 429 errors.
- **Session injection:** the app keeps its session in `localStorage` (`tt_token`, `tt_user`, `tt_token_expires`). The setup project writes these, then checks that the UI accepts them.
- **No DB access:** all state is checked through API reads (e.g. `GET /events/{id}.availableSeats`).
- **Shared account caps:** 9 bookings and 6 own events per account. Tests clean up their own bookings, seat assertions use own events only, and cap tests run serially (`@account-exclusive`).
- **SRS vs app differences** are never "fixed" by weakening a test. The test asserts the SRS, is marked `test.fail()` with an `srs-gap` annotation, and the difference is logged as a *possible defect or SRS gap*.

More detail: [docs/architecture.md](docs/architecture.md) (system under test), [ADR-0001](docs/adr/0001-playwright-javascript-pom.md) (framework), [docs/qa-strategy.md](docs/qa-strategy.md).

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
