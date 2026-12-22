# TicketTrail AI-driven QA

## Project
AI-driven QA for TicketTrail (app: https://www.qapracticelabs.com/tickets,
API spec: https://www.qapracticelabs.com/api/tickets/openapi.json).
Flow: SRS -> system design -> architecture + ADR -> QA strategy (AI-reviewed) -> test plan -> UI + API tests -> GitHub.

## Source of truth
- `docs/srs.md` (IDs `FR-*`, `API-*`, `NFR-*`). Never edit it unless I explicitly ask in that prompt.
- Report any app vs SRS difference as "possible defect or SRS gap" — do not silently pick a side.

## Credentials
- Only from `.env` (`BASE_URL`, `TT_EMAIL`, `TT_PASSWORD`); template in `.env.example`.
- Use my own account only, never the shared demo account.
- Never print, log, or commit secrets. `.env` and `playwright/.auth/` are git-ignored.

## Tech stack
- Playwright + JavaScript (CommonJS: `require` / `module.exports`).
- Page objects in `src/pages/`; API client `src/api/ApiClient.js`.
- Endpoint paths live only in `src/api/endpoints.js` (no hard-coded paths elsewhere).
- Tests in `tests/ui/` and `tests/api/`.

## Coding rules
- Locators: `getByRole` > `getByLabel` > `getByPlaceholder` > `getByTestId`.
- No `waitForTimeout`; use web-first assertions (`await expect(locator).toBeVisible()` etc.).
- One behaviour per test. Title: `"<SRS-ID> should <result> when <condition>"`.
- Cancel bookings created by a test in `afterEach` via the API.
- Mark anything unconfirmed (selectors, endpoints, behaviour) with `[verify]`.

## Docs rules
- `docs/architecture.md`, `docs/qa-strategy.md`, `docs/adr/` (one ADR per decision), `docs/ai-review-log.md`.
- AI reviews return findings only; I decide what to apply and log it in `docs/ai-review-log.md`.

## Skills and agents
- `/architecture-designer` — architecture + ADRs
- `/test-strategy` — QA strategy draft
- `/risk-based-testing` — risk ranking / P1 selection
- `/review-qa-strategy` — senior QA lead review of `docs/qa-strategy.md` (findings table only)
- `qa-strategy-reviewer` subagent — read-only document reviewer, same table format

## How to work with me
- Use Plan Mode for any change touching more than 2 files.
- Say when you are unsure; don't guess silently.
- Run `npx playwright test` after changing tests and report the real result.

## Commands
- `npm ci` / `npx playwright install` — setup
- `npx playwright test` — all tests
- `npx playwright test tests/api` / `tests/ui` — one suite
- `npx playwright test --repeat-each=3 <file>` — stability check
- `npx playwright show-report` — HTML report

## Definition of done (per test)
- Cites an SRS ID in its title.
- Passes 3 runs in a row (`--repeat-each=3`).
- No hard waits.
- Cleans up its own data.
