# TicketTrail — System Architecture (QA view)

> Source: OpenAPI 3.0.3 spec "TicketTrail API" v1.0.0, fetched 13 Dec 2026 from
> https://www.qapracticelabs.com/api/tickets/openapi.json, read against `docs/srs.md` v1.2.
> Only the OpenAPI spec is used as a source (the SRS is used only for ID mapping). The app's JavaScript, the api-docs page and live probes were not used.
> Anything that is inference rather than spec text is marked **[verify]**.
> Updated 13 Dec 2026 with the user's manual check of the app (§8.3). Only facts confirmed by that check lost their
> **[verify]** tag. Where the check didn't cover something, the spec value is kept for now.

## 1. Overview

| Item | Value |
|---|---|
| UI base | `https://www.qapracticelabs.com/tickets` (from SRS / CLAUDE.md; not in spec) |
| API base (spec `servers`) | `https://www.qapracticelabs.com/api/tickets` |
| Format | JSON request/response bodies |
| Auth | HTTP bearer (`bearerAuth`), global default; turned off per operation for register, login, health, config |
| Tags | Auth, Events, Bookings, Meta |
| Path constants | `src/api/endpoints.js` (paths relative to `/api/tickets`) |

Spec description (verbatim summary): every account is an isolated sandbox; featured events are shared and read-only;
own events and bookings are private; limits are 6 custom events and 9 bookings per account (the oldest is replaced);
send `X-Chaos-Mode: 1` for random latency.

## 2. System context

```mermaid
flowchart LR
    guest([Guest])
    user([Registered user])
    tester([QA tester / CI])

    subgraph TT[TicketTrail]
        ui["Web UI<br/>/tickets"]
        api["REST API<br/>/api/tickets<br/>Bearer auth"]
        db[("Database<br/>no test access")]
    end

    pwui["Playwright UI tests<br/>tests/ui"]
    pwapi["Playwright API tests<br/>tests/api + ApiClient"]

    guest -->|login / register| ui
    user -->|browse, book, cancel| ui
    ui -->|"JSON + Authorization: Bearer [verify]"| api
    api --> db
    tester --> pwui --> ui
    tester --> pwapi -->|HTTPS JSON| api
    pwui -.->|setup / cleanup via API| api

    style db stroke-dasharray: 5 5
```

The database is inferred from `GET /health` (`dbStatus`) and the `POST /bookings` note "all in one transaction".
Tests can't reach it; all state checks go through the API.

## 3. Endpoints (all 17 operations, 11 paths)

Auth: **none** = `security: []` in the spec; **Bearer** = global `bearerAuth`. Every Bearer operation documents 401 `{"success":false,"error":"Unauthorized"}`.

| Method | Path | Purpose | Auth | Key fields (request → response, codes) | SRS ID |
|---|---|---|---|---|---|
| POST | `/auth/register` | Register a new account | none | `email` (email), `password` (min 6) → 201 `token`, `user{id,email}`; 400 validation or "Email already registered" | API-01, FR-REG-01..04 |
| POST | `/auth/login` | Log in, receive bearer token | none | `email`, `password` → 200 `token`, `user{id,email}`; 400 "Invalid credentials"/validation; 404 "User not found"; 429 "Too many requests" | API-02, API-15, FR-AUTH-01/02 |
| GET | `/auth/me` | Validate token, return identity | Bearer | → 200 `user{userId,email}`; 401 | API-03 |
| GET | `/events` | List featured + own events, soonest first | Bearer | query `category`, `city`, `search`, `minPrice`, `maxPrice`, `from`, `to`, `availableOnly`, `sort`, `page` (≥1), `limit` (1–100, default 10) → 200 `data[Event]`, `pagination`; 400 | API-04, API-05, FR-EVT-01..05 |
| POST | `/events` | Create own event | Bearer | `EventInput` (title ≥3, category, venue, city, future `eventDate`, price ≥0, totalSeats ≥1) → 201 `data[Event]`; 400. 7th event deletes the oldest and its bookings | API-13 |
| GET | `/events/{id}` | Get one event (incl. seat counts) | Bearer | → 200 `data[Event]` (`availableSeats`, `totalSeats`, `isStatic`); 404 "not found or owned by someone else" | API-06, API-11, FR-EVT-07, FR-SEAT-01 |
| PUT | `/events/{id}` | Update own event | Bearer | `EventInput` → 200; 400; 403 "Featured events are read-only"; 404 | API-12, API-13 |
| DELETE | `/events/{id}` | Delete own event and its bookings | Bearer | → 200 `Message`; 403 featured; 404 | API-12, API-13 |
| GET | `/bookings` | List own bookings, newest first | Bearer | query `eventId`, `status` (`confirmed`/`cancelled`), `page`, `limit` → 200 `data[Booking]`, `pagination`; 400 | API-09, FR-TKT-01 |
| POST | `/bookings` | Book tickets | Bearer | `eventId`, `customerName` (≥2), `customerEmail`, `customerPhone` (≥10 chars), `quantity` (1–10) → 201 `data[Booking]` with `bookingRef`; 400 validation or "Only N seat(s) available"; 404 event | API-07, API-08, FR-BKG-01/02, FR-SEAT-04/06 |
| DELETE | `/bookings` | Clear all own bookings | Bearer | → 200 `message`, `deleted` (count) | API-16, FR-TKT-09 |
| POST | `/bookings/bulk-cancel` | Cancel several bookings | Bearer | `ids` (1–100 ints ≥1) → 200 `cancelled`, `notFound[]` (ids not yours are skipped); 400 | API-11, API-16 |
| GET | `/bookings/ref/{ref}` | Find booking by reference | Bearer | path `ref` (e.g. `TKT-7Q2M9X`) → 200 `data[Booking]`; 404 | API-09, API-11 |
| GET | `/bookings/{id}` | Get one booking | Bearer | → 200 `data[Booking]`; 404 "not found or someone else's" | API-11, FR-TKT-05/06 |
| DELETE | `/bookings/{id}` | Cancel booking, release seats | Bearer | → 200 `Message`; 404 | API-10, FR-TKT-02 |
| GET | `/health` | API and database health | none | → 200 `status`, `timestamp`, `dbStatus` | — (not in SRS) |
| GET | `/config` | Sandbox limits and categories | none | → 200 `maxCustomEvents`, `maxBookings`, `maxTicketsPerBooking`, `categories[]` | SRS §2 constraints |

### 3.1 Schemas (constraints from the spec)
| Schema | Fields and constraints |
|---|---|
| Credentials | `email` (format email, required), `password` (minLength 6, required) |
| AuthResponse | `success`, `token`, `user{id,email}` |
| Event | `id`, `title`, `description` (nullable), `category` (Conference/Concert/Sports/Workshop/Festival), `venue`, `city`, `eventDate` (date-time), `price` (BDT, 0 = free), `totalSeats`, `availableSeats`, `imageUrl` (nullable), `isStatic` (true = featured, read-only), `createdAt`, `updatedAt` |
| EventInput | required `title` (≥3), `category`, `venue`, `city`, `eventDate` (future), `price` (≥0), `totalSeats` (≥1); optional `description`, `imageUrl` (uri) |
| Booking | `id`, `eventId`, `customerName`, `customerEmail`, `customerPhone`, `quantity`, `totalPrice` (BDT), `status` (confirmed/cancelled), `bookingRef`, `createdAt`, `updatedAt`, `event` (Event) |
| BookingInput | required `eventId`, `customerName` (≥2), `customerEmail` (email), `customerPhone` (≥10), `quantity` (1–10) |
| Pagination | `total`, `page`, `limit`, `totalPages` |
| ValidationError | `success:false`, `error` ("Validation failed"), `details[{field,message}]` |
| Message | `success`, `message` |

## 4. Authentication

1. **Get a token:** `POST /auth/login` (or `POST /auth/register`) with `{email, password}`. The response body has `token` (example `12|Qm9vay…`) and `user`.
2. **Use it:** send header `Authorization: Bearer <token>` (securityScheme `bearerAuth`, type `http`, scheme `bearer`). The spec applies it to every operation except register, login, `/health` and `/config`.
3. **Check it:** `GET /auth/me` → 200 with `userId`, `email`, or 401.
4. **Failure:** 401 `{"success":false,"error":"Unauthorized"}`, described as "Missing, invalid or expired token".
5. **Expiry: not stated in the spec.** The 401 description mentions "expired", but no lifetime is given **[verify]**.
6. **Logout/revocation: no endpoint in the spec.** Whether a token stays valid after UI logout is unknown **[verify]**.
7. **Rate limit:** login can return 429 "Too many requests"; threshold and window not stated **[verify]**.
8. **Token format:** looks like a `<id>|<secret>` personal access token (from the example) **[verify]**. Treat it as opaque.

## 5. Main user flows

| # | Flow | Steps (endpoint) | SRS IDs |
|---|---|---|---|
| F1 | Register | UI form → `POST /auth/register` → token saved → home | FR-REG-01..08, API-01 |
| F2 | Login / logout | UI form at `/tickets/login` (fields Email, Password; button Sign In) → `POST /auth/login` (spec; the UI's request not yet captured **[verify]**) → token; logout has no API endpoint in the spec **[verify UI behaviour]** | FR-AUTH-01..09, API-02, API-03 |
| F3 | Browse and search | `GET /events?search=&category=&city=&…&page=` | FR-EVT-01..06, API-04, API-05 |
| F4 | Event details and availability | `GET /events/{id}` → `availableSeats`/`totalSeats` | FR-EVT-07, FR-SEAT-01..03, API-06 |
| F5 | Book | `POST /bookings` → 201 `bookingRef`; `GET /events/{id}` shows fewer seats | FR-BKG-01..06, FR-SEAT-04..06, API-07, API-08 |
| F6 | My Tickets and details | `GET /bookings?page=&limit=` → `GET /bookings/{id}` or `/bookings/ref/{ref}` | FR-TKT-01, FR-TKT-06, API-09 |
| F7 | Cancel | `DELETE /bookings/{id}` → seats released; clear all: `DELETE /bookings` | FR-TKT-02..04, FR-TKT-07, FR-TKT-09, API-10, API-16 |
| F8 | Data isolation | User B calls `GET`/`DELETE /bookings/{A-id}`, `GET /bookings/ref/{A-ref}`, `POST /bookings/bulk-cancel`, `GET /events/{A-event}` → 404 / `notFound` | FR-TKT-05, API-11, NFR-SEC-02 |
| F9 | Test setup / cleanup | `POST /auth/login` → `DELETE /bookings` (clean slate) → optional `POST /events` (small `totalSeats`) → test → `DELETE /bookings/{id}` / `DELETE /events/{id}` | supports all; NFR-REL-01/02 |
| F10 | Keyboard-only core flow | Login → open event → set quantity → Book → My Tickets → Cancel → confirm, using only Tab/Shift+Tab/Enter/Space/Esc; focus visible at every step (same endpoints as F2, F4, F5, F7) | NFR-A11Y-02 |

### 5.1 Booking sequence (F4 → F5 → F7)

```mermaid
sequenceDiagram
    actor U as User
    participant UI as Web UI [verify]
    participant API as API /api/tickets
    U->>UI: open event
    UI->>API: GET /events/{id} (Bearer)
    API-->>UI: 200 Event {price, availableSeats, totalSeats}
    U->>UI: set quantity, fill name/email/phone, Book
    UI->>API: POST /bookings {eventId, customer*, quantity}
    alt enough seats
        API-->>UI: 201 Booking {bookingRef TKT-XXXXXX, status confirmed, totalPrice}
    else not enough seats
        API-->>UI: 400 "Only N seat(s) available"
    else event missing
        API-->>UI: 404 "Event with id N not found"
    end
    U->>UI: My Tickets → Cancel → confirm
    UI->>API: DELETE /bookings/{id}
    API-->>UI: 200 Message (seats released)
```

## 6. Test seams

| Seam | What we use it for | Notes |
|---|---|---|
| UI | Page objects in `src/pages/` for login, register, events, event details, My Tickets, booking details | Role/label locators first. Login page confirmed: `getByLabel('Email')`, `getByLabel('Password')`, `getByRole('button', { name: 'Sign In' })`; other pages not yet inspected **[verify]**. Auth state reuse via Playwright `storageState` depends on where the UI stores the token **[verify]** |
| API | `src/api/ApiClient.js` + `endpoints.js` for API tests, and for setup/teardown of UI tests | Fast, deterministic login; `DELETE /bookings` for a clean slate; `POST /events` with small `totalSeats` for isolated seat/oversell tests (NFR-REL-02) |
| DB | **None.** | State is checked through API reads only: `GET /events/{id}.availableSeats`, `GET /bookings`, `GET /bookings/{id}.status` |
| Network | Playwright `page.route` to stub 4xx/5xx/slow responses (FR-EVT-06 error state, FR-TKT-04 rollback, NFR-PERF-03 indicators); header `X-Chaos-Mode: 1` for real random latency (spec) | — |
| Config | `GET /config` to read limits at runtime instead of hard-coding 6 / 9 / 10 | Public, no token |
| Error body check | `ApiClient` checks every non-2xx response it receives: the body is `{success:false, error}` (+ `details[{field,message}]` for validation), with no stack trace, SQL, file path or framework name | API-14. Runs in every API test, so it isn't a separate suite |

## 7. Testability risks

| # | Risk | Impact on tests | Mitigation |
|---|---|---|---|
| R1 | Max 9 bookings per account, the oldest is silently replaced | Parallel tests on one account delete each other's bookings → flaky | Per ADR-0001: each worker owns its events, each test keeps ≤ 3 live bookings and cancels them after the test, `workers: 2` on CI, and cap-sensitive tests run in a serial `@account-exclusive` step |
| R2 | Max 6 own events; a 7th deletes the oldest **and its bookings** | Event fixtures can wipe another test's bookings | Delete own events in teardown; serialise event-creating tests |
| R3 | Featured events are shared across all users | `availableSeats` on featured events can change between two reads | Assert on deltas only on own events, or use own events for seat-count tests |
| R4 | No seat-level resource (quantity only) | A seat sold twice can only be detected through counts | Test quantity limits and oversell (NFR-REL-02). Not an SRS gap: SRS v1.2 defines seats as counted, not selectable |
| R5 | Token lifetime not in spec; no way to get a short-lived token | Expiry (API-03 "expired", NFR-SEC-06) can't be tested in one run | Out of scope until the lifetime is confirmed **[verify]**; raise as SRS gap / open question |
| R6 | Isolation needs a second account | FR-TKT-05/API-11 blocked with one `.env` account | Add `TT_EMAIL_2`/`TT_PASSWORD_2` (needs your approval; changes CLAUDE.md rule) |
| R7 | No idempotency key on `POST /bookings` | Double submit is only prevented in the UI (if at all) | Test FR-BKG-04 in the UI; API double POST is expected to create 2 bookings **[verify]** |
| R8 | Chaos latency and intentionally slow flows | Timeouts, flaky waits | Web-first assertions, explicit per-assertion timeouts ≤ 15 s, no hard waits |
| R9 | Login rate limit (429) | Many logins per run can lock tests out | Log in once per worker (`storageState` / cached token) |
| R10 | Another user's resource returns 404 (spec), never 403 | Tests must not accept 403 as a pass if 404 is specified | Assert exactly 404 and no data in the body |

## 8. Gap analysis

### 8.1 SRS requirements the API does not support (each is a possible defect or SRS gap)
| SRS ID | Gap |
|---|---|
| FR-BKG-03 | A confirmation step before booking is UI-only; the API has no draft/confirm step |
| FR-BKG-04 | No idempotency key or duplicate detection on `POST /bookings` |
| FR-AUTH-02, NFR-SEC-04 | The spec documents a distinct 404 "User not found" for unknown emails, which conflicts with the generic-message requirement |
| FR-REG-04 | The spec enforces `password` minLength 6 only; upper/digit/symbol and length 8 are not in the API contract |
| FR-AUTH-04 | No logout or token-revocation endpoint |
| FR-AUTH-06, NFR-SEC-06 | Token lifetime is not stated |
| FR-EVT-01, FR-EVT-08 | "Upcoming only" and "past events not bookable" aren't in the spec. Only `EventInput.eventDate` must be in the future; `GET /events` and `POST /bookings` state no date rule **[verify]** |
| FR-EVT-03, FR-TKT-01 | The UI shows 9 events per page and 5 bookings per page (My Tickets); the API default is 10. Not a gap in the API, but tests must pass `limit` explicitly (9 for events, 5 for bookings) when comparing with the UI |
| FR-BKG-01, API-08 | The SRS asks for a "valid 10-digit phone" in the UI; the API only requires `customerPhone` ≥ 10 characters of any kind. Possible defect or SRS gap |
| FR-TKT-02, FR-TKT-07, API-10 | `DELETE /bookings/{id}` documents only 200/404. Whether a cancelled booking stays with `status: cancelled` and what a repeat cancel returns aren't stated |
| FR-TKT-08 | The refund eligibility check has no endpoint (client-side only) |
| API-15, NFR-SEC-05 | 429 is documented, but no threshold or window |
| NFR-PERF-01 | The spec states no performance targets |

### 8.2 API features the SRS does not mention
| Feature | Note |
|---|---|
| `GET /health` (public) | Exposes `dbStatus`; not in SRS. Candidate for API-14 (no internal details) |
| `GET /config` (public) | Limits + categories; SRS uses the values but has no requirement for the endpoint |
| `PUT /events/{id}` | Updating own events: only mentioned in passing (API-12/13) |
| Event `category` enum, `imageUrl`, `description` | Category filter is in FR-EVT-05, but no requirement covers the enum values or images |
| `price: 0` = free event | No SRS rule for free events (total ৳0) |
| `customerName/Email/Phone` on a booking | A booking can be made for someone other than the account holder; no SRS rule about that |
| `GET /bookings?eventId=&status=` filters | Only mentioned in API-09; no UI requirement |
| `GET /bookings/ref/{ref}` | Lookup by reference; not exposed in UI requirements |
| `POST /bookings/bulk-cancel` skips ids silently | `notFound` behaviour only covered under isolation (API-11) |
| `X-Chaos-Mode: 1` header | Used in NFR-REL-03, but there's no requirement on chaos behaviour itself |
| 7th own event deletes the oldest **and its bookings** | Side effect not in SRS (SRS only mentions the 6-event limit) |
| `/events` `availableOnly` = "no seats left **for you**" | Per-user wording suggests per-user availability **[verify meaning]** |

### 8.3 SRS vs app differences (manual check, 13 Dec 2026)

Source: the user's manual check of the login page, and the spec where the check did not cover something.
Every row is a **possible defect or SRS gap**; neither side has been chosen. `docs/srs.md` was not edited.

| # | SRS ID | SRS says | App / spec shows | Source |
|---|---|---|---|---|
| D1 | FR-AUTH-02, NFR-SEC-04 | Wrong password and unknown email show the **same generic** message, which doesn't reveal which field was wrong | UI shows "incorrect email" for a **wrong password**: it names a field, and the wrong one **[verify exact wording and casing]** | Manual check |
| D2 | API-02 | Wrong password → 400 "Invalid credentials" | UI text "incorrect email" differs from the spec's API error "Invalid credentials". Either the UI rewrites the message or the API returns different text **[verify the API response body]** | Manual check vs spec |
| D3 | FR-AUTH-02, NFR-SEC-04 | Unknown email gives the same message as a wrong password | Spec documents 404 "User not found" for an unknown email (account enumeration). UI text for an unknown email not checked yet **[verify]** | Spec |
| D4 | FR-BKG-01/03/04, FR-REG-04, FR-AUTH-04/06, FR-EVT-01/08, FR-TKT-02/07/08, API-10, API-15, NFR-PERF-01, NFR-SEC-06 | See §8.1 | See §8.1: each row there is a possible defect or SRS gap | Spec |

Labels match: the SRS names the login fields Email and Password, and the app shows **Email**, **Password** and a **Sign In** button. The SRS doesn't state the idle button text (only "Signing in…" while busy, FR-AUTH-09), so "Sign In" is recorded here, not flagged.

**Observations not applied:**
- The captured login request was `GET /test/login`. `https://www.qapracticelabs.com/test/login` returns **404** (anonymous probe, 13 Dec 2026), so it isn't TicketTrail's login call; it is probably a page load from another app. The spec's `POST /auth/login` is kept and stays **[verify]** until the UI's request is captured from `/tickets/login` (DevTools → Network → Fetch/XHR → the request after clicking Sign In).
- That request carried Laravel session cookies (`laravel-session`, `XSRF-TOKEN`), not an `Authorization: Bearer` header. Because the request isn't TicketTrail's, this doesn't confirm or contradict bearer auth, and the "token sent as" finding stays **[verify]**. Cookie values are deliberately not recorded here.

## 9. Non-functional and client-side test design

Added by review round DESIGN-R1 (22 Dec 2026, `docs/ai-review-log.md`). These are design decisions only; no tests exist yet.
Every check follows CLAUDE.md: web-first assertions only and no `waitForTimeout`.

| SRS ID | Design | Seam | Notes |
|---|---|---|---|
| FR-REG-02, FR-AUTH-03 | A request counter (`page.on('request')`) records `POST /auth/register` / `POST /auth/login`. Submit invalid input, assert the field message, then assert the counter is 0 | UI + network | The counter matches paths from `endpoints.js` |
| FR-BKG-01 | Same counter for `POST /bookings`. The test also asserts the three field messages and that Email is prefilled with the account email | UI + network | Phone rule mismatch: see §8.1 |
| FR-EVT-07 | Own event created with no `description` → the details page shows "No description provided." | UI + API setup | Uses an own event, so no shared data is involved |
| NFR-PERF-01 | 20 sequential calls each to `POST /auth/login`, `GET /events` and `GET /bookings`, chaos off. The test computes p95 and reports it against the 1 s target | API | Nightly and informational, not a merge gate. One `GET /events` took 1.4 s on 13 Dec **[verify]**. The login calls count toward the 429 limit, so this runs in the `@account-exclusive` step |
| NFR-PERF-02 | `goto` the login page and the events page, then a web-first `toBeVisible({ timeout: 3_000 })` on the form or the first event card | UI | Chaos off. The timeout itself is the assertion |
| NFR-PERF-03 | `page.route` delays the call (e.g. 2 s). The test asserts a busy indicator (spinner, skeleton or busy button text) with `toBeVisible({ timeout: 500 })`, then the result or error within 15 s | UI + network | Covers login, the events list, booking and the refund check |
| NFR-SEC-03 | One `request.get('http://www.qapracticelabs.com/tickets/login', { maxRedirects: 0 })` → 308, with a `Location` that starts with `https://` | API (no token) | The full URL comes from `BASE_URL` with the scheme swapped |
| NFR-A11Y-01 | axe scan (tags `wcag2a`, `wcag2aa`, `wcag21aa`) on login, register, events, event details and My Tickets: 0 critical and 0 serious violations | UI | Needs `@axe-core/playwright`: **proposed dev dependency, not installed until the owner approves** |
| NFR-A11Y-02 | Flow F10 (§5) driven only with `page.keyboard`. At each step the test asserts the focused element with `expect(locator).toBeFocused()` | UI | Books on an own event and cancels after the test |
| NFR-A11Y-03 | Every input is found with `getByLabel`. After an invalid submit, the error text is linked to its field through `aria-describedby` or announced through an `aria-live` region **[verify which]** | UI | Locator rule in ADR-0001 |
| NFR-A11Y-04 | The `ConfirmDialog` component asserts that focus moves inside the dialog when it opens, that Esc closes it, and that focus returns to the trigger | UI | Covers the cancel and clear-all dialogs. If the app uses a native dialog, record a possible defect or SRS gap **[verify]** |
| NFR-USE-01 | After an invalid submit, each error is a sibling of or described by its field, it names the rule, and the first invalid field `toBeFocused()` | UI | Register, login and booking forms |
| NFR-USE-02 | A shared assertion helper checks every displayed price and total against `^৳\d{1,3}(,\d{3})*(\.\d{2})?$` **[verify decimals]** | UI | Used on cards, details, the booking total and My Tickets |
