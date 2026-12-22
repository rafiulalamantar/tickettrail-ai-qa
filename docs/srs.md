# TicketTrail — Software Requirements Specification (v1.2, 13 Dec 2026)

> Rebuilt from the live sources below (login and register pages, the app's own JavaScript, the OpenAPI spec,
> and unauthenticated API probes on 13 Dec 2026). Anything not confirmed by the app or the spec is marked **[verify]**.
> Where this SRS and the live app disagree, log it as a "possible defect or SRS gap".

## 1. Introduction

**Purpose:** numbered, testable requirements (`FR-*`, `API-*`, `NFR-*`) that every test case, QA document and
AI-generated artifact in this project traces back to.

**Sources**
- App: https://www.qapracticelabs.com/tickets (pages `/login`, `/register`; logic in `assets/js/tickets.js`)
- API docs: https://www.qapracticelabs.com/tickets/api-docs
- OpenAPI 3.0.3: https://www.qapracticelabs.com/api/tickets/openapi.json (base URL `https://www.qapracticelabs.com/api/tickets`)

**In scope:** registration, login/logout and session, event listing/search/filter, event details and seat
availability, booking, My Tickets, booking details, cancellation, token-secured REST API, data isolation between accounts.

**Out of scope:** payments, email delivery, referral programme, plan upgrade (Free/Pro demo), command palette,
mobile apps, load/stress testing. Managing your own events (`/tickets/admin/*`, `POST/PUT/DELETE /events`) is out of
scope as a feature, but it may be used as a **test-data helper** (API-13).

| Term | Meaning |
|---|---|
| Event | A show with title, category, date/time, venue, city, price (BDT) and seat capacity |
| Featured event | Seeded, shared, read-only event (`isStatic: true`) |
| Own event | Event created by the current account; visible only to that account |
| Seat availability | `availableSeats` of `totalSeats` for an event. Seats are **counted, not individually selectable** |
| Booking | Confirmed reservation of 1–10 tickets for one event by one account |
| Ticket reference | Unique booking reference `TKT-` + 6 uppercase letters/digits, e.g. `TKT-7Q2M9X` |
| Sandbox | Private data space of one registered account (own events + bookings) |
| Token | Bearer credential returned by register/login; stored by the UI in `localStorage` (`tt_token`) |
| Chaos mode | Practice mode adding random latency/UI noise: `?chaos=1` (UI) or header `X-Chaos-Mode: 1` (API) |
| BDT | Bangladeshi Taka, shown as ৳ |

## 2. Overall description

| User class | Access |
|---|---|
| Guest | Login, Register, API docs, `GET /health`, `GET /config` |
| Registered user | All booking features on own sandbox only; featured events read-only |
| Shared demo user (`demo@practice.test`) | Same as registered, but data is shared and may change at any time. **Not used for testing in this project** |
| API client | Same rights as the token's user |

**Constraints**
- Public practice site; no DB access. All checks go through the UI or the public API.
- Registered accounts are deleted 30 days after registration (`TT.accountDays = 30`).
- Sandbox limits (from `GET /config`): 6 own events, 9 bookings per account (the oldest is replaced), 10 tickets per booking.
- Some flows are intentionally slow (refund check ≈ 4 s; 2–7 s in chaos mode), and chaos mode adds random latency.
- Session protection is client-side: protected pages return HTTP 200 and the page's script redirects to login when there is no valid token.
- Environment: latest Chrome desktop ≥ 1280×720 is the primary target; API is HTTPS + JSON.

**Assumptions:** featured events are seeded and always present; each test run uses the tester's own account (from `.env`);
tests clean up their bookings.

## 3. Functional requirements

P1 = must work for release · P2 = important · P3 = nice to have

### 3.1 Registration (FR-REG)
| ID | Requirement | P | Acceptance criteria |
|---|---|---|---|
| FR-REG-01 | Register with Email, Password, Confirm Password | P1 | Valid unique email + compliant matching password → account created, user is signed in and lands on `/tickets` with "Account created! Welcome to TicketTrail." |
| FR-REG-02 | Email must have a valid format | P1 | `user@` or `plainaddress` → "Enter a valid email" under Email; no `POST /auth/register` request is sent |
| FR-REG-03 | Email must be unique | P1 | Registering an already-registered email → error "Email already registered" is shown; login with the new password fails **[verify where the message renders]** |
| FR-REG-04 | Password ≥ 8 chars with ≥ 1 uppercase, ≥ 1 digit, ≥ 1 symbol | P1 | `Abcdef1!` accepted. `Abc1!xy` (7), `abcdef1!` (no upper), `Abcdefg!` (no digit), `Abcdefg1` (no symbol) each show "Password must be at least 8 characters with an uppercase letter, a number and a symbol" and send no request |
| FR-REG-05 | Live password rule checklist | P3 | Each rule item gets the met state as soon as the typed password satisfies it **[verify the checklist is visible]** |
| FR-REG-06 | Password and confirmation must match | P2 | Mismatch → "Passwords do not match" under Confirm Password; no request |
| FR-REG-07 | All fields required | P2 | Empty submit → an error under each of the 3 fields; focus moves to the first invalid field; no request |
| FR-REG-08 | Account lifetime is disclosed | P3 | Register page shows an account-expiry note (`data-testid=account-expiry-note`) that mentions 30 days **[verify text]** |

### 3.2 Login and session (FR-AUTH)
| ID | Requirement | P | Acceptance criteria |
|---|---|---|---|
| FR-AUTH-01 | Sign in with email + password | P1 | Valid credentials → lands on `/tickets`, shows "Welcome back!", and the nav shows the account email |
| FR-AUTH-02 | Wrong credentials rejected with one generic message | P1 | Wrong password for an existing email and an unknown email show the **same** message, and neither reveals which field was wrong (see 6.2 #2) |
| FR-AUTH-03 | Email and password validated before sending | P1 | Invalid email → "Enter a valid email"; empty password → "Password is required"; no `POST /auth/login` request |
| FR-AUTH-04 | Logout | P1 | Log out → `/tickets/login` with "You have been logged out"; `tt_token` is removed from `localStorage`; browser Back to a protected page ends on login **[verify Back]** |
| FR-AUTH-05 | Protected pages need a session | P1 | Opening `/tickets`, `/tickets/events`, `/tickets/bookings` with no token → redirect to `/tickets/login` with "Please sign in to continue" |
| FR-AUTH-06 | Session expires | P2 | Token lifetime is 1440 min. With `tt_token_expires` in the past, loading a protected page → login with "Your session has expired. Please sign in again." |
| FR-AUTH-07 | Signed-in users skip auth pages | P3 | With a valid token, opening `/tickets/login` or `/tickets/register` → redirect to `/tickets` |
| FR-AUTH-08 | Password fields masked | P3 | Password and Confirm Password inputs have `type=password` |
| FR-AUTH-09 | Sign-in button shows progress | P3 | While the request runs the button reads "Signing in…" and cannot be clicked again **[verify disabled]** |

### 3.3 Event listing (FR-EVT)
| ID | Requirement | P | Acceptance criteria |
|---|---|---|---|
| FR-EVT-01 | List upcoming events, soonest first | P1 | `/tickets/events` shows event cards ordered by date ascending; each card shows title, date/time, venue, city, price in BDT and a seats indicator **[verify card fields]** |
| FR-EVT-02 | Result count | P2 | Shows "N events found" (singular "1 event found"), equal to `pagination.total` from the API for the same filters |
| FR-EVT-03 | Pagination, 9 per page | P2 | Page 1 shows ≤ 9 cards; Next/Previous change pages; URL shows `?page=N` for N > 1; no Previous on page 1, no Next on the last page **[verify]** |
| FR-EVT-04 | Text search over title, description and venue | P2 | Typing triggers one request after a 400 ms pause; status "Showing results for “x”"; no match → empty state with a Clear filters action; matching is case-insensitive **[verify]** |
| FR-EVT-05 | Filters: category, city, price range, date range, seats available, sort | P2 | Each filter narrows results to items that satisfy it; active filters show as chips; Reset restores the full list. Min > Max price shows a filter error and no results **[verify message]** |
| FR-EVT-06 | Loading and error states | P2 | While loading, skeleton cards are shown and the grid has `aria-busy=true`; on API failure an error box with Retry is shown and Retry reloads |
| FR-EVT-07 | Event details page | P1 | `/tickets/events/{id}` shows title, date, venue, city, description ("No description provided." if empty) and price; an unknown or foreign id shows a not-found state **[verify]** |
| FR-EVT-08 | Past events not bookable | P2 | A past event shows no booking form, or booking it fails with a clear error **[verify: past events may not be listed at all]** |

### 3.4 Seats (FR-SEAT)
| ID | Requirement | P | Acceptance criteria |
|---|---|---|---|
| FR-SEAT-01 | Seat availability shown | P1 | > 10 left: "N seats available"; 1–10 left: "N seat(s) left!"; capacity line "A of T seats left", with A/T equal to `availableSeats`/`totalSeats` from `GET /events/{id}` |
| FR-SEAT-02 | Quantity 1 to min(10, available) | P1 | Minus is disabled at 1; Plus is disabled at the max; label shows "(max N)" where N = min(10, availableSeats) |
| FR-SEAT-03 | Sold-out events cannot be booked | P1 | `availableSeats = 0` → booking form hidden, sold-out message shown, mobile button reads "Sold out" |
| FR-SEAT-04 | Availability re-checked at booking time | P1 | If seats were taken after the page loaded and quantity > availableSeats, booking fails with "Only N seat(s) available"; no booking is created |
| FR-SEAT-05 | Total updates with quantity | P2 | Total = price × quantity, formatted in BDT, updated on every +/- click; breakdown reads "৳P × Q tickets" |
| FR-SEAT-06 | Seats decrease after booking | P1 | After booking Q tickets, the details page and `GET /events/{id}` show availableSeats reduced by exactly Q |

### 3.5 Booking (FR-BKG)
| ID | Requirement | P | Acceptance criteria |
|---|---|---|---|
| FR-BKG-01 | Booking form validation | P1 | Name < 2 chars → "Enter your full name"; bad email → "Enter a valid email"; phone with < 10 digits → "Enter a valid 10-digit phone"; Email is prefilled with the account email; no request while invalid |
| FR-BKG-02 | Successful booking | P1 | Valid form → toast "Booking confirmed!"; success panel shows a reference matching `^TKT-[A-Z0-9]{6}$`, name, quantity and total; booking appears in My Tickets |
| FR-BKG-03 | Confirmation step before booking | P2 | A dialog lists event, quantity and total with Confirm/Cancel; Cancel creates no booking **[verify: app source posts on submit with no dialog; see 6.2 #4]** |
| FR-BKG-04 | Double submit creates one booking | P1 | Button shows "Booking…" while busy; two rapid clicks on Book → `GET /bookings` total rises by exactly 1 |
| FR-BKG-05 | Booking cap per account | P2 | With 9 bookings, a new booking succeeds, the total stays 9 and the oldest reference is gone |
| FR-BKG-06 | Booking survives reload | P2 | After a page reload the booking is still listed with the same reference and status `confirmed` |

### 3.6 My Tickets and cancellation (FR-TKT)
| ID | Requirement | P | Acceptance criteria |
|---|---|---|---|
| FR-TKT-01 | My Tickets lists own bookings, newest first | P1 | `/tickets/bookings` shows 5 per page; each card shows reference, event title, date, ticket count, city, total, status, View Details and Cancel Booking |
| FR-TKT-02 | Cancel after confirmation | P1 | Cancel Booking → dialog "Cancel this booking?" naming the reference and seat count; "Yes, cancel it" → success toast, the booking leaves the active list or shows `cancelled` **[verify which]**, and the event's availableSeats rises by the quantity |
| FR-TKT-03 | Dismissing the dialog changes nothing | P2 | "Keep it" or Esc → booking still `confirmed`; availableSeats unchanged |
| FR-TKT-04 | Failed cancel is rolled back | P2 | If the API refuses, the card reappears with a "Not cancelled" error toast (testable by routing `DELETE /bookings/*` to an error) |
| FR-TKT-05 | No access to another user's booking | P1 | Opening `/tickets/bookings/{id}` for another account's booking shows the not-found state and none of that booking's data |
| FR-TKT-06 | Booking details page | P2 | `/tickets/bookings/{id}` shows reference, status, event title/date/venue/city/category, name, email, phone, quantity, unit price, total, created date |
| FR-TKT-07 | Cancelled booking cannot be cancelled again | P2 | No active Cancel action for a cancelled booking; repeat API cancel fails (API-10) **[verify]** |
| FR-TKT-08 | Refund eligibility check (intentionally slow) | P2 | Check refund → spinner appears, result appears within 8 s: quantity 1 → "Eligible for refund."; quantity > 1 → "Not eligible for refund." |
| FR-TKT-09 | Clear all bookings | P3 | "Clear all" → confirmation dialog listing the impact; confirm → list empty, empty state shown; button disabled when there are 0 bookings |

## 4. API requirements
Base URL `https://www.qapracticelabs.com/api/tickets`. All bodies are JSON. Exact paths live in `src/api/endpoints.js`.

| ID | Requirement | P | Acceptance criteria |
|---|---|---|---|
| API-01 | Register: `POST /auth/register` | P1 | Valid → 201 with `token` and `user{id,email}`; duplicate email → 400 "Email already registered"; invalid body → 400 with `details[]` |
| API-02 | Login: `POST /auth/login` | P1 | Valid → 200 with `token` and `user`; empty body → 400 `Validation failed` with `details` for `email` and `password` (confirmed); wrong password → 400 "Invalid credentials" **[verify]**; unknown email → 404 "User not found" (confirmed, see 6.2 #2); no `token` on any failure |
| API-03 | Token required | P1 | Every endpoint except register, login, `/health` and `/config` returns 401 `{"success":false,"error":"Unauthorized"}` for a missing, malformed or expired token (missing on `/events` and malformed on `/bookings` confirmed); `GET /auth/me` with a valid token → 200 with `userId` and `email` |
| API-04 | List events: `GET /events` | P1 | 200 with `data[]` and `pagination{total,page,limit,totalPages}`; default limit 10; sorted by date ascending; `limit=101` or `page=0` → 400; page > totalPages → 200 with empty `data` **[verify]** |
| API-05 | Event filters and sort | P2 | `category` (enum), `city` (case-insensitive exact), `search`, `minPrice`/`maxPrice`, `from`/`to`, `availableOnly`, `sort` (`date`, `-date`, `price`, `-price`, `title`) each return only matching items in the requested order; `maxPrice < minPrice` or `to < from` → 400 |
| API-06 | Event and seat availability: `GET /events/{id}` | P1 | 200 with `availableSeats` and `totalSeats` matching the UI (FR-SEAT-01); unknown id or another user's own event → 404 "Event with id N not found" |
| API-07 | Create booking: `POST /bookings` | P1 | Valid → 201, `bookingRef` matches `^TKT-[A-Z0-9]{6}$`, `status=confirmed`, `totalPrice = price × quantity`; event availableSeats drops by `quantity` |
| API-08 | Booking validation | P1 | quantity 0 or 11 → 400; quantity > availableSeats → 400 "Only N seat(s) available"; missing/short `customerName` (< 2), bad `customerEmail`, `customerPhone` < 10 chars → 400 with `details[].field`; unknown `eventId` → 404 |
| API-09 | List own bookings: `GET /bookings` | P1 | 200, only the caller's bookings, newest first; `status` and `eventId` filters work; pagination as API-04; `GET /bookings/ref/{ref}` finds own booking by reference |
| API-10 | Cancel booking: `DELETE /bookings/{id}` | P1 | 200 with message; the event's availableSeats rises by the quantity; repeating the cancel → 404 or 400, never 200 **[verify code]** |
| API-11 | Data isolation | P1 | With user B's token, user A's booking via `GET`/`DELETE /bookings/{id}` → 404 and `GET /bookings/ref/{ref}` → 404, never A's data; `POST /bookings/bulk-cancel` with A's ids → `cancelled: 0`, ids listed in `notFound`; A's own event via `GET /events/{id}` → 404 |
| API-12 | Featured events are read-only | P2 | `PUT` or `DELETE /events/{id}` on an `isStatic` event → 403 "Featured events are read-only" |
| API-13 | Own events (test-data helper) | P2 | `POST /events` → 201 with `availableSeats = totalSeats`; past `eventDate`, title < 3 chars or totalSeats < 1 → 400; a 7th event replaces the oldest; `DELETE /events/{id}` removes the event and its bookings |
| API-14 | Error format and no internal details | P2 | Every 4xx/5xx body is `{success:false,error}` (+ `details[{field,message}]` for validation) and has no stack trace, SQL, file path or framework name |
| API-15 | Login rate limit | P3 | Repeated failed logins eventually return 429 "Too many requests" **[verify threshold and window]** |
| API-16 | Clear and bulk-cancel own bookings | P3 | `DELETE /bookings` → 200 with `deleted` count and the list is empty; `POST /bookings/bulk-cancel` with 0 or > 100 ids → 400 |

## 5. Non-functional requirements
| ID | Requirement | Measure |
|---|---|---|
| NFR-PERF-01 | API responsive | p95 < 1 s over 20 sequential calls each to `POST /auth/login`, `GET /events`, `GET /bookings`, chaos off **[verify: one unauthenticated `GET /events` took 1.4 s on 13 Dec]** |
| NFR-PERF-02 | UI responsive | Login page and first event card visible within 3 s of navigation, chaos off |
| NFR-PERF-03 | Slow flows give feedback | A busy indicator (spinner, skeleton or busy button text) appears within 0.5 s of the action; no wait longer than 15 s without a result or error |
| NFR-SEC-01 | Passwords never exposed | Password never appears in any API response, URL, query string or `localStorage`/`sessionStorage` |
| NFR-SEC-02 | User data isolated | FR-TKT-05 and API-11 pass |
| NFR-SEC-03 | HTTPS only | `http://` requests redirect to `https://` (308 confirmed on `/tickets/login`) |
| NFR-SEC-04 | No account enumeration | Login and register responses do not show whether an email exists (see 6.2 #2) |
| NFR-SEC-05 | Brute-force protection | Login is rate-limited (API-15) |
| NFR-SEC-06 | Token lifetime bounded | Token stops working (401) no later than 24 h after issue **[verify server-side expiry]** |
| NFR-A11Y-01 | WCAG 2.1 AA basics | axe-core (tags `wcag2a`, `wcag2aa`, `wcag21aa`) reports 0 critical and 0 serious violations on login, register, events, event details, My Tickets |
| NFR-A11Y-02 | Keyboard-only core flow | Login → open event → set quantity → book → cancel, with Tab/Enter/Space/Esc only and focus always visible |
| NFR-A11Y-03 | Labelled inputs | Every form input has an accessible name (`getByLabel` finds it); validation errors are announced or tied to the field **[verify aria-describedby/aria-live]** |
| NFR-A11Y-04 | Accessible dialogs | When a dialog opens, focus moves inside it; Esc closes it; focus returns to the trigger **[verify]** |
| NFR-USE-01 | Helpful validation | Every validation error appears next to its field and states the rule; on submit, focus moves to the first invalid field |
| NFR-USE-02 | Consistent money format | All prices and totals use ৳ with thousands separators |
| NFR-COMP-01 | Cross-browser | All P1 UI tests pass on Chromium, Firefox and WebKit at 1280×720 |
| NFR-COMP-02 | Small screens | At 375×667, a user can open an event and book via the mobile Book button **[verify]** |
| NFR-REL-01 | Seat count consistency | Book Q then cancel → availableSeats returns to the original value; failed bookings change nothing |
| NFR-REL-02 | No overselling | N parallel bookings on an own event with few seats: sum of successful quantities ≤ totalSeats and availableSeats never < 0 |
| NFR-REL-03 | Stable under chaos | P1 tests pass 3 runs in a row with chaos on (`?chaos=1` / `X-Chaos-Mode: 1`) using web-first waits only |

## 6. Open questions and observed differences

### 6.1 Open questions (verify in the live app)
- [ ] Does cancel remove the booking from My Tickets or keep it with status `cancelled`? (FR-TKT-02, FR-TKT-07)
- [ ] Status code for repeating a cancel: 404 or 400? (API-10)
- [ ] Wrong-password response: 400 "Invalid credentials" as the spec says? (API-02) — **Partly answered 13 Dec 2026:** the UI shows "incorrect email" (manual check; exact wording to confirm). The API status and body were not captured, so this stays open. See 6.3 #1–#2
- [ ] Are past events returned by `GET /events`, and can they be booked? (FR-EVT-08)
- [ ] Out-of-range page: empty list or 400? (API-04)
- [ ] Login rate-limit threshold and window (API-15)
- [ ] Server-side token expiry vs the UI's 1440-minute client expiry (FR-AUTH-06, NFR-SEC-06)
- [ ] Does Back after logout show a cached protected page? (FR-AUTH-04)
- [x] Is "Held" seat state used anywhere? No evidence in app or spec (FR-SEAT) — **Answered 13 Dec 2026:** no. The OpenAPI schemas have no seat resource and no seat state, only the `totalSeats` / `availableSeats` counts on Event (`docs/design/data-model.md`, `docs/design/interfaces.md` IF-07)

### 6.2 Possible defects or SRS gaps (found while writing this version)
| # | Observation | Source | Affects |
|---|---|---|---|
| 1 | Registration has no Full name field (email, password, confirm only) | register page | FR-REG-01 |
| 2 | Unknown email → 404 "User not found" and the UI says "No account found for this email…", which reveals that the account doesn't exist. Wrong password → 400 instead | probe + app JS | FR-AUTH-02, NFR-SEC-04 |
| 3 | API accepts passwords ≥ 6 chars (`minLength: 6`), but the UI requires 8 + upper + digit + symbol, so the API can create weaker passwords than the UI allows **[verify]** | spec vs app JS | FR-REG-04, API-01 |
| 4 | No confirmation dialog before booking; the form posts directly | app JS | FR-BKG-03 |
| 5 | Booking is by quantity (1–10); there is no seat map or individual seat selection | spec + app JS | FR-SEAT |
| 6 | Not enough seats → 400, not 409 | spec | API-08 |
| 7 | Protected pages return HTTP 200; the redirect happens only in client-side script | probe | FR-AUTH-05 |
| 8 | `GET /health` is public and exposes `dbStatus` | probe | API-14 |

### 6.3 Differences found in the design steps (13 Dec 2026)

Sources: `docs/architecture.md` §8, `docs/design/data-model.md`, `docs/design/interfaces.md` §3, and the user's manual check
of `/tickets/login`. **Possible defect** = the app or API behaves differently from a requirement. **SRS gap** = the SRS
is silent or underspecified about behaviour the app or API has. Requirement text is unchanged; these rows are for triage.

| # | Difference | Requirement ID | Type | Source |
|---|---|---|---|---|
| 1 | Wrong password shows "incorrect email" in the UI. The message names a field, and the wrong one, instead of one generic message **[verify exact wording]** | FR-AUTH-02, NFR-SEC-04 | Possible defect | Manual check |
| 2 | UI text "incorrect email" differs from the API's documented 400 "Invalid credentials" | API-02 | Possible defect | Manual check vs spec |
| 3 | Unknown email → 404 "User not found" in the spec. API-02 lists this as expected, while FR-AUTH-02 forbids revealing whether an account exists (also 6.2 #2) | FR-AUTH-02, API-02, NFR-SEC-04 | Possible defect | Spec |
| 4 | API accepts passwords of 6+ characters with no character rules, weaker than the UI rule (also 6.2 #3) | FR-REG-04, API-01 | Possible defect | Spec |
| 5 | The spec's 400 bodies for register, login and `POST /bookings` are `{success,error}` with no `details[]`; the SRS expects `details[]` / `details[].field` (login empty body was seen with `details` earlier, so the spec may be incomplete) **[verify live bodies]** | API-01, API-08 | Possible defect | Spec |
| 6 | The same user id is `user.id` in register/login responses but `user.userId` in `GET /auth/me` | API-01, API-02, API-03 | Possible defect | Spec |
| 7 | No confirmation step: the API has no draft or confirm step, and the form posts directly (also 6.2 #4) | FR-BKG-03 | Possible defect | Spec + app |
| 8 | `POST /bookings` has no idempotency key, so double-submit protection can only exist in the UI; a repeated API call is expected to create 2 bookings **[verify]** | FR-BKG-04 | SRS gap | Spec |
| 9 | No logout or token-revocation endpoint. Whether a token still works on the API after UI logout is not specified | FR-AUTH-04, NFR-SEC-06 | SRS gap | Spec |
| 10 | Server-side token lifetime is not in the spec; only the UI's 1440-minute client expiry is known (also 6.1) | FR-AUTH-06, NFR-SEC-06 | SRS gap | Spec |
| 11 | No date rule in the spec for listing or booking past events (also 6.1) | FR-EVT-01, FR-EVT-08 | SRS gap | Spec |
| 12 | Cancel semantics not in the spec: whether a cancelled booking stays visible as `cancelled`, and the repeat-cancel status (also 6.1) | FR-TKT-02, FR-TKT-07, API-10 | SRS gap | Spec |
| 13 | Whether `DELETE /bookings` (clear all) and `POST /bookings/bulk-cancel` release seats is not stated | API-16, NFR-REL-01 | SRS gap | Spec |
| 14 | Login 429 threshold and window not stated (also 6.1) | API-15, NFR-SEC-05 | SRS gap | Spec |
| 15 | Creating a 7th own event deletes the oldest event **and its bookings**; the SRS mentions only the replacement | API-13 | SRS gap | Spec |
| 16 | `GET /health` is public and exposes `dbStatus` (also 6.2 #8); `GET /config` has no requirement although tests rely on its limits | API-14, §2 constraints | Possible defect (`/health`), SRS gap (`/config`) | Spec |
| 17 | Free events (`price: 0`) are allowed; no requirement covers how a ৳0 total or a free event is shown | FR-SEAT-05, API-07 | SRS gap | Spec |
| 18 | Booking customer name, email and phone are separate from the account, so a booking can be made for someone else; the SRS only says the email is prefilled | FR-BKG-01, API-07 | SRS gap | Spec |
| 19 | `availableOnly` is described as "seats left **for you**", which suggests availability may differ per user **[verify]** | API-05, FR-SEAT-01 | SRS gap | Spec |
| 20 | `Event.imageUrl` (loaded by the browser from any host) has no requirement for display or a missing image | FR-EVT-01, FR-EVT-07 | SRS gap | Spec |

## 7. Change history

| Version | Date | Author | Change |
|---|---|---|---|
| v1.0 | — | Course instructor | Original SRS |
| v2.0 | 13 Dec 2026 | Claude Code (for the project owner) | Rebuilt from the login/register pages, the app's JavaScript, the OpenAPI spec and anonymous API probes |
| v1.2 | 13 Dec 2026 | Claude Code (edit explicitly allowed by the project owner) | Follows v2.0; numbered v1.2 at the owner's request. Added 6.3 (20 SRS-vs-app / SRS-vs-API differences, each marked possible defect or SRS gap); answered 1 open question in 6.1 and noted a partial answer on another; added this change history. **No requirement text changed** |
