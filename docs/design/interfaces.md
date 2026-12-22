# TicketTrail — Interfaces and Integration Points (QA view)

> Sources: OpenAPI 3.0.3 spec "TicketTrail API" v1.0.0 (https://www.qapracticelabs.com/api/tickets/openapi.json,
> fetched 13 Dec 2026), `docs/srs.md` v1.2, `docs/architecture.md`, `docs/design/data-model.md`.
> Anything **not in the spec** is marked **[verify]**. UI screens and browser storage come from the SRS, not the spec.
> Paths are relative to the API base `https://www.qapracticelabs.com/api/tickets`; in code they live only in `src/api/endpoints.js`.

## 0. Conventions used below

| Item | Value (from spec unless marked) |
|---|---|
| Auth scheme | `bearerAuth` (HTTP bearer), global default. Public (`security: []`): `POST /auth/register`, `POST /auth/login`, `GET /health`, `GET /config` |
| Auth failure | 401 `{"success":false,"error":"Unauthorized"}` = "Missing, invalid or expired token" (every Bearer operation) |
| Error envelope | `{success:false, error}`; validation errors on `/events`, `/bookings` (GET), bulk-cancel use `ValidationError` = `{success:false, error:"Validation failed", details[{field,message}]}` |
| Success envelope | `{success:true, data, message?}`; lists add `pagination{total,page,limit,totalPages}` |
| Not owned | Another user's event or booking → **404** (never 403) |
| Not documented anywhere in the spec | 5xx responses, 429 on any endpoint except login, response headers, CORS, token lifetime, logout **[verify]** |
| External services | **None declared in the spec** (no payment, email, SMS or SSO; `servers` lists only `qapracticelabs.com`). `customerEmail` is collected, but no confirmation email is documented **[verify]** |

## 1. Interface catalogue

Types: **UI->API** = a screen calls the API; **API->data** = the API reads/writes its store (not reachable by tests,
observed through API reads); **external** = leaves the TicketTrail system or is a public/meta entry point.
"API client" means the endpoint has no screen and is used by API tests and scripts.

| ID | Interface | Type | Endpoint or screen | Request | Response | Auth | Error cases | SRS IDs |
|---|---|---|---|---|---|---|---|---|
| IF-01 | Register | UI->API | `/tickets/register` → `POST /auth/register` | `Credentials {email (format email), password (min 6)}` | 201 `AuthResponse {success, token, user{id,email}}` | none | 400 validation; 400 "Email already registered" | FR-REG-01..04, API-01, NFR-SEC-01 |
| IF-02 | Login | UI->API | `/tickets/login` → `POST /auth/login` | `Credentials {email, password}` | 200 `AuthResponse` | none | 400 "Invalid credentials" / validation; 404 "User not found"; 429 "Too many requests" | FR-AUTH-01..03, API-02, API-15, NFR-SEC-04/05 |
| IF-03 | Token handling (store + send) | UI->API | Browser storage `tt_token`, `tt_token_expires` **[verify]** → header `Authorization: Bearer <token>` on every protected call | Token string, format like `12\|Qm9vay…` (opaque) | — (enables every Bearer interface) | Bearer | 401 missing / malformed / expired; lifetime not in spec (SRS says 1440 min) **[verify]**; no logout/revoke endpoint | FR-AUTH-04..07, API-03, NFR-SEC-06 |
| IF-04 | Who am I (token check) | UI->API | App start / route guard **[verify]** → `GET /auth/me` | — | 200 `{success, user{userId,email}}` | Bearer | 401 | API-03, FR-AUTH-05 |
| IF-05 | List / search events | UI->API | `/tickets/events` → `GET /events` | query `category` (enum), `city`, `search`, `minPrice`/`maxPrice` (0–1 000 000), `from`, `to`, `availableOnly`, `sort` (`date`,`-date`,`price`,`-price`,`title`), `page` (≥1), `limit` (1–100, default 10) | 200 `{success, data[Event], pagination}` | Bearer | 400 ValidationError; 401 | FR-EVT-01..06, API-04, API-05 |
| IF-06 | Event details + seat availability | UI->API | `/tickets/events/{id}` → `GET /events/{id}` | path `id` | 200 `{success, data: Event}` incl. `availableSeats`, `totalSeats`, `isStatic` | Bearer | 404 "Event with id N not found" (unknown or someone else's); 401 | FR-EVT-07, FR-SEAT-01..03, API-06, API-11 |
| IF-07 | Seat selection (quantity) | UI->API | Event details booking form (+/- control); no API call until IF-08 **[verify]** | quantity 1..min(10, `availableSeats`) | Total = price × quantity (client-side) | Bearer (page) | Sold out → form hidden; seat map / seat states **not in spec** **[verify]** (possible defect or SRS gap) | FR-SEAT-02, FR-SEAT-03, FR-SEAT-05 |
| IF-08 | Create booking | UI->API | Event details form → `POST /bookings` | `BookingInput {eventId, customerName (≥2), customerEmail (email), customerPhone (≥10 chars), quantity (1–10)}` | 201 `{success, data: Booking, message:"Booking confirmed!"}`; `bookingRef` `TKT-XXXXXX` | Bearer | 400 validation; 400 "Only N seat(s) available"; 404 "Event with id N not found"; 401. 10th booking replaces the oldest | FR-BKG-01..06, FR-SEAT-04, FR-SEAT-06, API-07, API-08 |
| IF-09 | List own bookings | UI->API | `/tickets/bookings` (My Tickets) → `GET /bookings` | query `eventId`, `status` (`confirmed`/`cancelled`), `page`, `limit` (1–100) | 200 `{success, data[Booking], pagination}`, newest first | Bearer | 400 ValidationError; 401 | FR-TKT-01, API-09, NFR-SEC-02 |
| IF-10 | Booking details by id | UI->API | `/tickets/bookings/{id}` → `GET /bookings/{id}` | path `id` | 200 `{success, data: Booking}` with nested `event` | Bearer | 404 "Booking with id N not found" (unknown or someone else's); 401 | FR-TKT-05, FR-TKT-06, API-11 |
| IF-11 | Booking lookup by reference | UI->API (API client only **[verify UI use]**) | `GET /bookings/ref/{ref}` | path `ref` e.g. `TKT-7Q2M9X` | 200 `{success, data: Booking}` | Bearer | 404 `Booking with reference "X" not found`; 401 | API-09, API-11 |
| IF-12 | Cancel booking | UI->API | My Tickets → "Cancel this booking?" dialog → `DELETE /bookings/{id}` | path `id` | 200 `Message {success, message}`; seats released | Bearer | 404; 401. Repeat cancel and whether the row stays as `cancelled` are **not in spec** **[verify]** | FR-TKT-02..04, FR-TKT-07, API-10, NFR-REL-01 |
| IF-13 | Bulk cancel | UI->API (API client only **[verify]**) | `POST /bookings/bulk-cancel` | `{ids: int[1..100], each ≥1}` | 200 `{success, message, cancelled, notFound[int]}` | Bearer | 400 ValidationError (0 or >100 ids); 401; ids not yours → silently in `notFound` | API-11, API-16 |
| IF-14 | Clear all bookings | UI->API | My Tickets "Clear all" → `DELETE /bookings` | — | 200 `{success, message:"N booking(s) cleared", deleted}` | Bearer | 401 | FR-TKT-09, API-16 |
| IF-15 | Own events create / update / delete | UI->API (API client only **[verify]**) | `POST /events`, `PUT /events/{id}`, `DELETE /events/{id}` | `EventInput {title ≥3, category, venue, city, eventDate (future), price ≥0, totalSeats ≥1, description?, imageUrl? (uri)}` | 201 / 200 `{success, data: Event, message}`; DELETE 200 `Message` | Bearer | 400 ValidationError; 403 "Featured events are read-only"; 404; 401. 7th event deletes the oldest **and its bookings** | API-12, API-13 |
| IF-16 | Booking transaction: event check, seat check, total, reference | API->data | Inside `POST /bookings` → D2 Events, D3 Seats, D4 Bookings | eventId, quantity | Booking row + `availableSeats − quantity`, "all in one transaction" | — | Oversell under concurrency; partial write **[verify]** (not observable except via API reads) | NFR-REL-01, NFR-REL-02, FR-SEAT-04, FR-SEAT-06 |
| IF-17 | Seat release on cancel / delete | API->data | Inside `DELETE /bookings/{id}`, `DELETE /bookings`, bulk-cancel, `DELETE /events/{id}` → D3, D4 | booking ids | `availableSeats + quantity` per cancelled booking **[verify for clear-all and bulk-cancel]** | — | Double release on repeat cancel **[verify]** | API-10, NFR-REL-01 |
| IF-18 | Sandbox housekeeping (limits and retention) | API->data | Booking cap (9), own-event cap (6), account deletion after 30 days (SRS) **[verify]** | — | Oldest booking / event (+ its bookings) silently removed | — | Tests on one account delete each other's data | FR-BKG-05, API-13, SRS §2 |
| IF-19 | Health | external | `GET /health` | — | 200 `{status, timestamp (date-time), dbStatus}` | none | Only 200 documented; unhealthy body and status not in spec **[verify]** | API-14 (no internal details) — no direct SRS ID (gap) |
| IF-20 | Config (limits + categories) | external | `GET /config` | — | 200 `{maxCustomEvents, maxBookings, maxTicketsPerBooking, categories[]}` | none | Only 200 documented | SRS §2 constraints — no direct SRS ID (gap) |
| IF-21 | Chaos latency switch | external | Request header `X-Chaos-Mode: 1` (spec); UI `?chaos=1` (SRS) **[verify]** | header on any request | Same contract, random extra latency | — | Timeouts; any behaviour other than latency **[verify]** | NFR-REL-03 |
| IF-22 | Event images | external | Browser loads `Event.imageUrl` from any host **[verify]** | URL from event data (nullable, uri on input) | Image bytes from a third party | none | Broken / slow image; `imageUrl: null` placeholder **[verify]** | — (no SRS ID; gap) |
| IF-23 | Refund eligibility check | UI only (no API) **[verify]** | Booking details "Check refund" | booking quantity | "Eligible for refund." (quantity 1) / "Not eligible for refund." (> 1), within 8 s | page session | Spinner never resolves | FR-TKT-08 |
| IF-24 | OpenAPI document | external | `GET /openapi.json` (served at the API base, not listed in `paths`) | — | OpenAPI 3.0.3 JSON | none | Spec drift vs live API | — (contract source for all schema tests) |

## 2. Contract tests per interface

Each bullet is one test; the title follows `"<SRS-ID> should <result> when <condition>"`. **Schema** means validating
the body against the matching `components.schemas` entry in the spec. That needs a JSON-schema validator (e.g. Ajv),
which is not installed yet **[verify before adding a dependency]**. **Auth failure** is shown once per interface;
the shared set is "no header / malformed token / expired token → 401 `Unauthorized`, no data".
**Error body (API-14)** applies to every error response in every interface below: `ApiClient` checks the
`{success:false, error}` shape and that the body has no stack trace, SQL, file path or framework name
(`docs/architecture.md` §6, added in DESIGN-R1).

### IF-01 Register
- **Status:** API-01 should return 201 when the email is new and the password has ≥6 chars; 400 when the email is already registered; 400 when the email or password is missing.
- **Required fields:** API-01 should return `token` (non-empty string) and `user.id` (int) and `user.email` equal to the request email.
- **Schema:** body matches `AuthResponse`. The spec's 400 schema is `{success,error}` with no `details[]`, but SRS API-01 expects `details[]`. Assert what the spec says and log the difference as a **possible defect or SRS gap**.
- **Rules vs UI:** FR-REG-04 should reject `abcdef` (6 chars, no upper/digit/symbol) at the API too. The spec only requires min 6, so expect 201. **Possible defect or SRS gap.**
- **Auth failure:** none needed (public). NFR-SEC-01: the response never contains `password`.

### IF-02 Login
- **Status:** API-02 should return 200 for valid credentials; 400 for an empty body (with `details` for `email` and `password`); 400 "Invalid credentials" for a wrong password; 404 "User not found" for an unknown email (spec).
- **Required fields:** `token`, `user.id`, `user.email`.
- **Schema:** `AuthResponse`; error bodies `{success:false, error}`.
- **Enumeration:** FR-AUTH-02 / NFR-SEC-04 should give the same status and message for unknown email and wrong password. The spec says 404 vs 400, so this test is expected to fail. **Possible defect or SRS gap.**
- **Rate limit:** API-15 should return 429 "Too many requests" after repeated failed logins against a throwaway email (threshold **[verify]**). The test is tagged `@account-exclusive` and runs last in that serial step, after every other test. If the limit is per IP rather than per email **[verify]**, it could block the next run's setup login.

### IF-03 Token handling
- **Auth failure:** API-03 should return 401 `Unauthorized` on every Bearer operation for (a) no header, (b) `Bearer garbage`, (c) `Basic …` scheme, (d) a token with the secret part changed. A data-driven test over `endpoints.js`.
- **Public set:** API-03 should return non-401 for register, login, `/health`, `/config` with no header.
- **Expiry:** NFR-SEC-06 should return 401 for a token older than 24 h. Not testable in one run; lifetime not in spec **[verify]**.
- **Logout:** FR-AUTH-04 should remove `tt_token` from `localStorage` on logout **[verify key name]**. Whether the old token still works on the API afterwards is not specified **[verify]**.
- **No leak:** NFR-SEC-01: the token never appears in a URL or query string.

### IF-04 Who am I
- **Status / fields:** API-03 should return 200 with `user.userId` and `user.email` equal to the logged-in account.
- **Consistency:** `user.userId` from `/auth/me` should equal `user.id` from login. The field names differ (`userId` vs `id`), so log as a **possible defect or SRS gap** if the values differ.
- **Auth failure:** shared 401 set.

### IF-05 List / search events
- **Status:** API-04 should return 200 with no params; 400 for `limit=0`, `limit=101`, `page=0`, `category=Opera`, `sort=foo`, `minPrice=-1`; 200 with empty `data` for page > totalPages **[verify]**.
- **Required fields:** every item has `id`, `title`, `category`, `venue`, `city`, `eventDate`, `price`, `totalSeats`, `availableSeats`, `isStatic`; `pagination` has `total`, `page`, `limit`, `totalPages`.
- **Schema:** each item matches `Event`; 400 matches `ValidationError` with `details[].field` naming the bad param.
- **Semantics:** default order is `eventDate` ascending; `limit` default 10; `0 ≤ availableSeats ≤ totalSeats` for every item; `availableOnly=true` returns no item with `availableSeats = 0`.
- **Filter rules (API-05):** `maxPrice < minPrice` → 400; `to < from` → 400; `city` matches exactly but ignores case (`dhaka` returns the same items as `Dhaka`).
- **Auth failure:** shared 401 set.

### IF-06 Event details + seat availability
- **Status:** API-06 should return 200 for a featured id and for an own event id; 404 for id 999999; 404 (not 403) for another user's own event (needs a second account).
- **Required fields / schema:** `data` matches `Event`; `availableSeats` and `totalSeats` are integers with `0 ≤ availableSeats ≤ totalSeats`.
- **Seat contract:** FR-SEAT-01 should show the same `availableSeats` / `totalSeats` in the UI as this response.
- **Auth failure:** shared 401 set.

### IF-07 Seat selection (quantity)
- **No API contract:** there is no seat resource or seat-hold endpoint, so "one seat in two bookings" can only be checked through counts (IF-08, IF-16). This is **not a gap under SRS v1.2**, which defines seats as counted, not individually selectable.
- FR-SEAT-02 should cap the + control at min(10, `availableSeats`) from IF-06 (UI test, mocked `availableSeats = 3` via `page.route`).
- FR-SEAT-03 should hide the booking form when IF-06 returns `availableSeats: 0` (mocked).

### IF-08 Create booking
- **Status:** API-07 should return 201 for a valid body; API-08 should return 400 for `quantity` 0, 11, missing, or `"2"` (string) **[verify coercion]**, i.e. **a booking with no seats** is rejected; 400 "Only N seat(s) available" when quantity > availableSeats; 404 for an unknown `eventId`.
- **Required fields:** `data.id`, `data.eventId` = request, `data.quantity` = request, `data.status = "confirmed"`, `data.bookingRef` matches `^TKT-[A-Z0-9]{6}$`, `data.totalPrice = event.price × quantity` (incl. `price: 0` → 0), `message = "Booking confirmed!"`.
- **Schema:** `data` matches `Booking` (with nested `event`). The spec's 400 schema is `{success,error}` with no `details[]`, but SRS API-08 expects `details[].field`. **Possible defect or SRS gap.**
- **No side effects on failure:** API-08 should leave `availableSeats` and the `GET /bookings` total unchanged after any 400/404.
- **One seat in two bookings:** NFR-REL-02 should never confirm more than `totalSeats` in total when parallel requests race on an own event with `totalSeats = 2` (see IF-16).
- **Duplicate submit:** FR-BKG-04: two identical `POST /bookings` create two bookings; there is no idempotency key in the spec. Record the observed behaviour **[verify]**; the UI test owns FR-BKG-04.
- **Auth failure:** shared 401 set.
- **Cleanup:** cancel every booking created, in `afterEach` (IF-12).

### IF-09 List own bookings
- **Status:** API-09 should return 200; 400 for `status=pending`, `limit=101`, `page=0`.
- **Required fields / schema:** items match `Booking`; `pagination` present; order is `createdAt` descending.
- **Filters:** `status=cancelled` returns only cancelled; `eventId=N` returns only that event.
- **Isolation:** API-11 should never list another account's booking (second account needed).
- **Auth failure:** shared 401 set.

### IF-10 Booking details by id
- **Status:** API-11 should return 200 for own id, 404 for an unknown id, 404 (not 403) with no booking data for another user's id.
- **Schema:** `data` matches `Booking`; nested `event.id = data.eventId`.
- **Auth failure:** shared 401 set.

### IF-11 Booking lookup by reference
- **Status:** API-09 should return 200 for an own `bookingRef`; 404 with the reference in the message for `TKT-ZZZZZZ`; 404 for another user's ref (API-11).
- **Schema / fields:** same `Booking` as IF-10 for the same booking (id, ref, totals equal).
- **Input edge:** lower-case ref and malformed ref (`ABC`) → 404, not 500 **[verify]**.
- **Auth failure:** shared 401 set.

### IF-12 Cancel booking
- **Status:** API-10 should return 200 with `Message` for an own confirmed booking; 404 for an unknown id; 404 for another user's id (API-11); a repeat cancel → 404 or 400, never 200 **[verify code]**.
- **Effect:** `availableSeats` rises by exactly `quantity`; `GET /bookings/{id}` afterwards shows `status: "cancelled"` or 404 **[verify which]**.
- **Auth failure:** shared 401 set.

### IF-13 Bulk cancel
- **Status:** API-16 should return 400 for `ids: []`, 101 ids, `ids: [0]`, `ids: ["a"]`, missing `ids`.
- **Required fields:** `cancelled` (int) = number of own ids; `notFound` (int[]) = the rest.
- **Isolation:** API-11 should return `cancelled: 0` and list every id in `notFound` when all ids belong to another account, and those bookings stay `confirmed`.
- **Auth failure:** shared 401 set.

### IF-14 Clear all bookings
- **Status / fields:** API-16 should return 200 with `deleted` (int) equal to the previous `pagination.total`, and `GET /bookings` then returns `total: 0`.
- **Effect:** seats released on the affected events **[verify]** (IF-17).
- **Auth failure:** shared 401 set.

### IF-15 Own events
- **Status:** API-13 should return 201 for a valid `EventInput`, with `availableSeats = totalSeats`; 400 for past `eventDate`, `title` of 2 chars, `totalSeats: 0`; API-12 should return 403 for `PUT`/`DELETE` on an `isStatic` event; 404 for another user's event. (Other `EventInput` rules are not tested: own events are a test-data helper, not an in-scope feature, per SRS §1. Trimmed in DESIGN-R1.)
- **Schema:** `data` matches `Event`; 400 matches `ValidationError`.
- **Cascade:** API-13 should make the event's bookings return 404 after `DELETE /events/{id}`.
- **Auth failure:** shared 401 set.
- **Cleanup (ADR-0001):** most tests use the worker-scoped `ownEvent` fixture, which is deleted at worker teardown. An event created inside a test is deleted in that test's fixture teardown. The 7th-event test (which deletes the oldest event and its bookings) is `@account-exclusive` and runs serially.

### IF-16 Booking transaction (API->data)
- NFR-REL-02 should keep the sum of confirmed quantities ≤ `totalSeats` and `availableSeats ≥ 0` after N parallel `POST /bookings` on an own event with few seats (**one seat in two bookings**).
- NFR-REL-01 should leave `availableSeats` unchanged after a failed booking (validation, not enough seats, unknown event).
- FR-SEAT-06 should reduce `availableSeats` by exactly `quantity` after a 201.

### IF-17 Seat release (API->data)
- NFR-REL-01 should restore `availableSeats` to the original after book Q → cancel.
- API-10 should not release seats twice on a repeat cancel **[verify]**.
- API-16 should release seats for bulk-cancel and clear-all **[verify; not stated in spec]**.

### IF-18 Sandbox housekeeping (API->data)
- FR-BKG-05 should keep `pagination.total` at 9 and remove the oldest `bookingRef` when a 10th booking is created (read the limit from IF-20).
- API-13 should delete the oldest own event and its bookings when a 7th event is created.
- Account deletion after 30 days: not testable in a run **[verify]**.

### IF-19 Health
- **Exposure (only test; the field contract was trimmed in DESIGN-R1 because no requirement asks for it):** API-14 should contain no version strings, hostnames or connection strings. `dbStatus` itself is internal state on a public endpoint: **possible defect or SRS gap**.

### IF-20 Config
- **Status / fields:** 200 with integer `maxCustomEvents`, `maxBookings`, `maxTicketsPerBooking` and `categories[]`.
- **Consistency:** `categories` equals the `Event.category` enum; `maxTicketsPerBooking` equals `BookingInput.quantity.maximum` (10). Tests read limits from here instead of hard-coding them.

### IF-21 Chaos latency switch
- NFR-REL-03 should return the same status codes and schemas for IF-05, IF-06, IF-08 and IF-12 with `X-Chaos-Mode: 1` as without (only latency changes).

### IF-22 Event images
- No API contract beyond `imageUrl` being nullable / a uri on input. UI test: a card with `imageUrl: null` or a 404 image (mocked with `page.route`) still renders title, date and price **[verify placeholder]**.

### IF-23 Refund eligibility check
- FR-TKT-08 should show "Eligible for refund." for quantity 1 and "Not eligible for refund." for quantity > 1 within 8 s, and send no API request **[verify]**.

### IF-24 OpenAPI document
- Should return 200 JSON with `openapi: 3.0.x` and the same 11 paths as `src/api/endpoints.js`. This detects spec drift before the schema tests run.

## 3. Open questions found while listing interfaces

| # | Question | Interfaces | Status |
|---|---|---|---|
| 1 | Register/login/booking 400 bodies: spec has no `details[]`; SRS API-01/API-08 expect it | IF-01, IF-02, IF-08 | Possible defect or SRS gap |
| 2 | `userId` (`/auth/me`) vs `id` (login) for the same user | IF-02, IF-04 | Possible defect or SRS gap |
| 3 | Token lifetime, logout revocation, 429 threshold | IF-02, IF-03 | Not in spec **[verify]** |
| 4 | Repeat cancel status; does a cancelled booking stay visible; do clear-all / bulk-cancel release seats | IF-12, IF-13, IF-14, IF-17 | Not in spec **[verify]** |
| 5 | No seat resource, so "one seat in two bookings" is only testable as an oversell count | IF-07, IF-16 | Not a gap under SRS v1.2 (seats are counted); closed in DESIGN-R1 |
| 6 | Isolation tests need a second account (`TT_EMAIL_2` / `TT_PASSWORD_2`) | IF-06, IF-09..IF-13, IF-15 | Waiting for your decision |
| 7 | Schema tests need a JSON-schema validator (e.g. Ajv) as a new dev dependency | all | Waiting for your decision |
