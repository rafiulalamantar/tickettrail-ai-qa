# TicketTrail — Data Model (QA view)

> Sources: `docs/srs.md` v1.2, `docs/architecture.md`, and the OpenAPI 3.0.3 spec "TicketTrail API" v1.0.0
> (https://www.qapracticelabs.com/api/tickets/openapi.json, fetched 13 Dec 2026).
> Anything inferred rather than stated in the spec is marked **[verify]**.

**Key finding before the diagrams:** the API is **quantity-based**. There is no seat resource, no venue resource and no
user field on a booking. `Event.venue` and `Event.city` are plain strings, and seats exist only as the counts
`Event.totalSeats` / `Event.availableSeats`. This matches SRS v1.2, which defines seats as **counted, not
individually selectable**, so it is **not a gap** (corrected in DESIGN-R1). The process "3.0 Select seats" means
quantity selection. The store "D3 Seats" and the entities Venue, Seat and BookingSeat are **speculative (not tested)**:
they guess at backend storage that neither the SRS nor the API contract exposes. No test may rely on them.

## 1. Context DFD (level 0)

```mermaid
flowchart LR
    guest["Guest"]
    user["Registered user"]
    client["API client<br/>(Playwright API tests, scripts)"]
    tt(("0<br/>TicketTrail<br/>system"))

    guest -->|"registration: email, password, confirm password"| tt
    guest -->|"login credentials: email, password"| tt
    tt -->|"auth result: token, user id + email / field errors"| guest

    user -->|"bearer token (session)"| tt
    user -->|"event query: search, category, city, price range, date range, availableOnly, sort, page"| tt
    user -->|"booking request: eventId, quantity, customer name / email / phone"| tt
    user -->|"ticket actions: view id or ref, cancel id, clear all"| tt
    tt -->|"event list + pagination; event details + availableSeats / totalSeats"| user
    tt -->|"booking confirmation: bookingRef, status, totalPrice / 'Only N seat(s) available'"| user
    tt -->|"My Tickets: own bookings, booking details, cancel result"| user

    client -->|"JSON requests + Authorization: Bearer; credentials, BookingInput, EventInput, bulk-cancel ids, X-Chaos-Mode"| tt
    tt -->|"JSON responses: AuthResponse, Event / Booking data, pagination, Message, ValidationError details, 401 / 404 / 429"| client
    client -->|"no-token requests: /health, /config"| tt
    tt -->|"status, dbStatus; limits (6 events, 9 bookings, 10 per booking), categories"| client
```

Notes:
- The trust boundary is the bearer token. Only register, login, `/health` and `/config` accept requests without one (API-03).
- A Registered user and an API client send the same data. The UI is one API client among others, so every UI rule
  (password strength FR-REG-04, the booking confirmation step FR-BKG-03, double-submit protection FR-BKG-04) can be
  bypassed through the API unless the server enforces it too.

**Test ideas this diagram reveals**
1. **API-03:** send every flow that carries a bearer token without one, with a malformed one and with an expired one.
   Each must return 401 `{"success":false,"error":"Unauthorized"}`. The four public endpoints must accept requests with no token.
2. **NFR-SEC-01:** no outbound flow (AuthResponse, `/auth/me`, Booking, error bodies, `localStorage`) contains the
   password that came in on the registration or login flow.
3. **FR-AUTH-02, NFR-SEC-04, API-14:** compare the error flow for "unknown email" with the one for "wrong password". The spec
   documents 404 vs 400, which reveals whether an account exists (**possible defect or SRS gap**). No error flow may
   contain a stack trace, SQL or a file path.

## 2. Level-1 DFD

```mermaid
flowchart LR
    guest["Guest"]
    user["Registered user"]
    client["API client"]

    p1(("1.0<br/>Register /<br/>Login"))
    p2(("2.0<br/>Browse<br/>events"))
    p3(("3.0<br/>Select<br/>seats"))
    p4(("4.0<br/>Book"))
    p5(("5.0<br/>Manage<br/>tickets"))

    d1[("D1 Users")]
    d2[("D2 Events")]
    d3[("D3 Seats [verify]")]
    d4[("D4 Bookings")]

    %% 1.0 Register / Login
    guest -->|"email, password (+ confirm)"| p1
    client -->|"Credentials JSON"| p1
    p1 -->|"new user: email, password hash [verify]"| d1
    d1 -->|"stored user + hash for credential check"| p1
    p1 -->|"token, user id + email / 400 / 404 / 429"| guest
    p1 -->|"token, user id + email"| client
    p1 -->|"authenticated userId (from token)"| p2
    p1 -->|"authenticated userId (from token)"| p4
    p1 -->|"authenticated userId (from token)"| p5

    %% 2.0 Browse events
    user -->|"search, filters, sort, page; event id"| p2
    client -->|"GET /events query, GET /events/{id}"| p2
    d2 -->|"featured events + caller's own events"| p2
    d3 -->|"availableSeats, totalSeats per event"| p2
    p2 -->|"event cards + pagination; event details; not-found"| user
    p2 -->|"Event JSON + pagination / 404"| client
    p2 -->|"chosen event: id, price, availableSeats"| p3

    %% 3.0 Select seats (quantity in the API)
    user -->|"quantity via +/- (1 to min(10, available))"| p3
    d3 -->|"current available count"| p3
    p3 -->|"max N, total = price x quantity, sold-out state"| user
    p3 -->|"eventId + quantity"| p4

    %% 4.0 Book
    user -->|"customer name, email, phone"| p4
    client -->|"BookingInput JSON"| p4
    d2 -->|"event price, eventDate, exists?"| p4
    d3 -->|"availability re-check at submit"| p4
    p4 -->|"seats taken: availableSeats - quantity"| d3
    p4 -->|"new booking: userId, eventId, quantity, totalPrice, status=confirmed, bookingRef"| d4
    p4 -->|"remove oldest booking when the 10th is added"| d4
    p4 -->|"bookingRef, totalPrice / 'Only N seat(s) available' / 404"| user
    p4 -->|"201 Booking / 400 details / 404"| client

    %% 5.0 Manage tickets
    user -->|"view id or ref, cancel id, clear all"| p5
    client -->|"GET / DELETE /bookings, bulk-cancel ids, ref lookup"| p5
    d4 -->|"caller's bookings only (filtered by userId)"| p5
    p5 -->|"status=cancelled / deleted rows"| d4
    p5 -->|"seats released: availableSeats + quantity"| d3
    p5 -->|"My Tickets list, booking details, cancel result"| user
    p5 -->|"Booking JSON, cancelled count, notFound ids / 404"| client
```

Notes:
- **3.0 Select seats** is quantity selection only: the API has no seat identities to select, which matches SRS v1.2.
- **D3 Seats** is speculative (not tested). In the API it is the `availableSeats` / `totalSeats` fields of an Event, so D2 and D3 may
  be one table **[verify]**.
- Not in the five requested processes: own-event maintenance (`POST` / `PUT` / `DELETE /events`) also writes D2, D3 and
  D4. Creating a 7th own event deletes the oldest event **and its bookings** (API-13; `docs/architecture.md` R2).
- 4.0 writes D3 and D4 for one request. The spec describes `POST /bookings` as "all in one transaction", so the two
  writes must succeed or fail together.

**Test ideas this diagram reveals**
1. **FR-SEAT-04, NFR-REL-01:** a booking that 4.0 rejects (quantity > availableSeats, unknown eventId, invalid
   customer fields) must write nothing. `GET /events/{id}.availableSeats` and the `GET /bookings` total stay unchanged.
2. **API-10, FR-TKT-07, NFR-REL-01:** the 5.0 → D3 "seats released" flow runs once per booking. Book Q, cancel →
   availableSeats is back to the original. Cancel again → not 200, and availableSeats does not rise a second time.
3. **FR-SEAT-04, NFR-REL-02:** the 3.0 → 4.0 hand-off uses a count that may be stale. Load an own event with 2 seats
   left in one context, book both in a second context, then submit 2 from the first → 400 "Only 0 seat(s) available"
   and no booking.

## 3. ER model

```mermaid
erDiagram
    USER |o--o{ EVENT : "owns (0..6 custom; featured have no owner)"
    USER ||--o{ BOOKING : "makes (0..9)"
    VENUE ||--o{ EVENT : "hosts [verify]"
    EVENT ||--|{ SEAT : "has totalSeats [verify]"
    EVENT ||--o{ BOOKING : "is booked by"
    BOOKING ||--|{ BOOKING_SEAT : "holds quantity 1..10 [verify]"
    SEAT ||--o{ BOOKING_SEAT : "is assigned in [verify]"

    USER {
        int id PK "AuthResponse.user.id; /auth/me returns userId"
        string email UK "format email; unique (FR-REG-03)"
        string passwordHash "never returned (NFR-SEC-01) [verify]"
        datetime createdAt "account deleted after 30 days [verify]"
    }
    EVENT {
        int id PK
        int ownerUserId FK "null for featured events [verify]"
        int venueId FK "API only has venue + city strings [verify]"
        string title "min 3"
        string description "nullable"
        string category "Conference, Concert, Sports, Workshop, Festival"
        datetime eventDate "must be in the future on create"
        decimal price "BDT, min 0, 0 = free"
        int totalSeats "min 1"
        int availableSeats "stored or derived [verify]"
        string imageUrl "nullable, uri"
        boolean isStatic "true = featured, read-only"
        datetime createdAt
        datetime updatedAt
    }
    VENUE {
        int id PK "[verify] entity inferred"
        string name "= Event.venue"
        string city "= Event.city"
    }
    SEAT {
        int id PK "[verify] entity inferred"
        int eventId FK "[verify]"
        string label "e.g. row and number [verify]"
        string status "available or booked [verify]"
    }
    BOOKING {
        int id PK
        int userId FK "not in Booking schema; implied by isolation [verify]"
        int eventId FK
        string bookingRef UK "TKT- + 6 [A-Z0-9]"
        string customerName "min 2"
        string customerEmail "format email"
        string customerPhone "min 10 chars"
        int quantity "1..10"
        decimal totalPrice "price x quantity, BDT"
        string status "confirmed or cancelled"
        datetime createdAt
        datetime updatedAt
    }
    BOOKING_SEAT {
        int bookingId PK, FK "[verify] entity inferred"
        int seatId PK, FK "[verify]"
    }
```

Where each part comes from:

| Element | Source | Status |
|---|---|---|
| USER `id`, `email` | `AuthResponse.user`, `Credentials` | Spec |
| USER `passwordHash`, `createdAt` | SRS §2 (accounts deleted after 30 days), NFR-SEC-01 | **[verify]** |
| EVENT fields, except the two FKs | `Event`, `EventInput` | Spec |
| EVENT `ownerUserId` | Spec text "own events are private", 404 for another user's event (API-06, API-11) | **[verify]** |
| BOOKING fields, except `userId` | `Booking`, `BookingInput` | Spec |
| BOOKING `userId` | Isolation: another user's booking → 404 (API-11) | **[verify]** |
| VENUE, SEAT, BOOKING_SEAT | Guess at backend storage; not in the API and not required by SRS v1.2 (seats are counted) | **Speculative (not tested)**, DESIGN-R1 |
| Cardinalities 0..6 events, 0..9 bookings, quantity 1..10 | Spec description, `GET /config`, `BookingInput.quantity` | Spec (limits may change; read `/config`) |

Note on the cardinalities: an Event booking has no upper limit in the model, but the business rule is
"sum of `quantity` over confirmed bookings ≤ `totalSeats`". The ER notation can't express that, so it is tested
directly (idea 1 below).

**Test ideas this diagram reveals**
1. **NFR-REL-02 (one seat in two bookings):** on an own event with `totalSeats = 2`, send several `POST /bookings`
   (quantity 1 or 2) in parallel. The sum of confirmed quantities must be ≤ 2 and `availableSeats` must never go below 0.
   Without a seat resource this is the only way to detect a seat that has been sold twice.
2. **API-08, API-07 (a booking with no seats):** `quantity` 0, negative, missing or 11 → 400 with `details[].field = quantity`
   and no row in `GET /bookings`. For a valid booking, `totalPrice = price × quantity`, including a free event
   (`price: 0` → `totalPrice: 0`).
3. **API-13, API-11 (orphans and ownership):** delete an own event (or create a 7th one) that has bookings. Each of its
   bookings must then return 404 from `GET /bookings/{id}` and `GET /bookings/ref/{ref}`, never a booking whose `event`
   is null. With a second account, the same ids must also return 404 (needs the second-account decision, `docs/architecture.md` R6).
