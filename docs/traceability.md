# TicketTrail — Requirements Traceability Matrix

> Source: `docs/srs.md` v1.2 (13 Dec 2026). Requirement names and priorities are copied from the SRS; the test level is the
> **primary** level chosen for automation (UI = Playwright browser test in `tests/ui/`, API = Playwright request test in
> `tests/api/`, Manual = not automatable in one run). Test case IDs, files and status are left empty for the test-plan step.

## 1. P1 and P2 requirements

| SRS ID | Requirement (short) | Priority | Test level (UI / API / Manual) | Test case IDs | Automated test file | Status |
|---|---|---|---|---|---|---|
| FR-REG-01 | Register with Email, Password, Confirm Password | P1 | UI |  |  |  |
| FR-REG-02 | Email must have a valid format | P1 | UI |  |  |  |
| FR-REG-03 | Email must be unique | P1 | UI |  |  |  |
| FR-REG-04 | Password ≥ 8 chars with ≥ 1 uppercase, ≥ 1 digit, ≥ 1 symbol | P1 | UI |  |  |  |
| FR-REG-06 | Password and confirmation must match | P2 | UI |  |  |  |
| FR-REG-07 | All fields required | P2 | UI |  |  |  |
| FR-AUTH-01 | Sign in with email + password | P1 | UI |  |  |  |
| FR-AUTH-02 | Wrong credentials rejected with one generic message | P1 | UI |  |  |  |
| FR-AUTH-03 | Email and password validated before sending | P1 | UI |  |  |  |
| FR-AUTH-04 | Logout | P1 | UI |  |  |  |
| FR-AUTH-05 | Protected pages need a session | P1 | UI |  |  |  |
| FR-AUTH-06 | Session expires | P2 | UI |  |  |  |
| FR-EVT-01 | List upcoming events, soonest first | P1 | UI |  |  |  |
| FR-EVT-02 | Result count | P2 | UI |  |  |  |
| FR-EVT-03 | Pagination, 9 per page | P2 | UI |  |  |  |
| FR-EVT-04 | Text search over title, description and venue | P2 | UI |  |  |  |
| FR-EVT-05 | Filters: category, city, price range, date range, seats available, sort | P2 | UI |  |  |  |
| FR-EVT-06 | Loading and error states | P2 | UI |  |  |  |
| FR-EVT-07 | Event details page | P1 | UI |  |  |  |
| FR-EVT-08 | Past events not bookable | P2 | Manual |  |  |  |
| FR-SEAT-01 | Seat availability shown | P1 | UI |  |  |  |
| FR-SEAT-02 | Quantity 1 to min(10, available) | P1 | UI |  |  |  |
| FR-SEAT-03 | Sold-out events cannot be booked | P1 | UI |  |  |  |
| FR-SEAT-04 | Availability re-checked at booking time | P1 | UI |  |  |  |
| FR-SEAT-05 | Total updates with quantity | P2 | UI |  |  |  |
| FR-SEAT-06 | Seats decrease after booking | P1 | UI |  |  |  |
| FR-BKG-01 | Booking form validation | P1 | UI |  |  |  |
| FR-BKG-02 | Successful booking | P1 | UI |  |  |  |
| FR-BKG-03 | Confirmation step before booking | P2 | UI |  |  |  |
| FR-BKG-04 | Double submit creates one booking | P1 | UI |  |  |  |
| FR-BKG-05 | Booking cap per account | P2 | API |  |  |  |
| FR-BKG-06 | Booking survives reload | P2 | UI |  |  |  |
| FR-TKT-01 | My Tickets lists own bookings, newest first | P1 | UI |  |  |  |
| FR-TKT-02 | Cancel after confirmation | P1 | UI |  |  |  |
| FR-TKT-03 | Dismissing the dialog changes nothing | P2 | UI |  |  |  |
| FR-TKT-04 | Failed cancel is rolled back | P2 | UI |  |  |  |
| FR-TKT-05 | No access to another user's booking | P1 | UI |  |  |  |
| FR-TKT-06 | Booking details page | P2 | UI |  |  |  |
| FR-TKT-07 | Cancelled booking cannot be cancelled again | P2 | UI |  |  |  |
| FR-TKT-08 | Refund eligibility check (intentionally slow) | P2 | UI |  |  |  |
| API-01 | Register: `POST /auth/register` | P1 | API |  |  |  |
| API-02 | Login: `POST /auth/login` | P1 | API |  |  |  |
| API-03 | Token required | P1 | API |  |  |  |
| API-04 | List events: `GET /events` | P1 | API |  |  |  |
| API-05 | Event filters and sort | P2 | API |  |  |  |
| API-06 | Event and seat availability: `GET /events/{id}` | P1 | API |  |  |  |
| API-07 | Create booking: `POST /bookings` | P1 | API |  |  |  |
| API-08 | Booking validation | P1 | API |  |  |  |
| API-09 | List own bookings: `GET /bookings` | P1 | API |  |  |  |
| API-10 | Cancel booking: `DELETE /bookings/{id}` | P1 | API |  |  |  |
| API-11 | Data isolation | P1 | API |  |  |  |
| API-12 | Featured events are read-only | P2 | API |  |  |  |
| API-13 | Own events (test-data helper) | P2 | API |  |  |  |
| API-14 | Error format and no internal details | P2 | API |  |  |  |

## 2. Non-functional requirements (no priority in the SRS)

The SRS gives NFRs no priority, so none is invented here. They are listed so they stay traceable, and are counted separately.

| SRS ID | Requirement (short) | Priority | Test level (UI / API / Manual) | Test case IDs | Automated test file | Status |
|---|---|---|---|---|---|---|
| NFR-PERF-01 | API responsive | — (not set in SRS) | API |  |  |  |
| NFR-PERF-02 | UI responsive | — (not set in SRS) | UI |  |  |  |
| NFR-PERF-03 | Slow flows give feedback | — (not set in SRS) | UI |  |  |  |
| NFR-SEC-01 | Passwords never exposed | — (not set in SRS) | API |  |  |  |
| NFR-SEC-02 | User data isolated | — (not set in SRS) | API |  |  |  |
| NFR-SEC-03 | HTTPS only | — (not set in SRS) | API |  |  |  |
| NFR-SEC-04 | No account enumeration | — (not set in SRS) | API |  |  |  |
| NFR-SEC-05 | Brute-force protection | — (not set in SRS) | API |  |  |  |
| NFR-SEC-06 | Token lifetime bounded | — (not set in SRS) | Manual |  |  |  |
| NFR-A11Y-01 | WCAG 2.1 AA basics | — (not set in SRS) | UI |  |  |  |
| NFR-A11Y-02 | Keyboard-only core flow | — (not set in SRS) | UI |  |  |  |
| NFR-A11Y-03 | Labelled inputs | — (not set in SRS) | UI |  |  |  |
| NFR-A11Y-04 | Accessible dialogs | — (not set in SRS) | UI |  |  |  |
| NFR-USE-01 | Helpful validation | — (not set in SRS) | UI |  |  |  |
| NFR-USE-02 | Consistent money format | — (not set in SRS) | UI |  |  |  |
| NFR-COMP-01 | Cross-browser | — (not set in SRS) | UI |  |  |  |
| NFR-COMP-02 | Small screens | — (not set in SRS) | UI |  |  |  |
| NFR-REL-01 | Seat count consistency | — (not set in SRS) | API |  |  |  |
| NFR-REL-02 | No overselling | — (not set in SRS) | API |  |  |  |
| NFR-REL-03 | Stable under chaos | — (not set in SRS) | UI |  |  |  |

## 3. Notes on test levels

- **Primary level only.** Most UI requirements also get an API check of the resulting state (e.g. FR-SEAT-06 reads `GET /events/{id}`), and the UI rule FR-REG-04 is also probed at the API (SRS 6.3 #4). Those checks belong to the same test case, not a second row.
- **FR-BKG-05 → API:** filling an account to 9 bookings is setup, not UI behaviour; the cap is checked through `GET /bookings`.
- **FR-EVT-08 → Manual:** an own event can't be created with a past date (`eventDate` must be in the future), and it is not known whether past featured events exist (SRS 6.1) **[verify]**. Becomes UI if a past event is found.
- **NFR-SEC-06 → Manual:** the 24 h token lifetime can't be observed in one run (SRS 6.3 #10).
- **NFR-REL-03 → UI:** it re-runs the P1 suites with chaos on; the API suite is re-run as well.
- **NFR-A11Y-01** needs `@axe-core/playwright`, which is not installed yet **[verify before adding]**.
- **Blocked until a second account is approved:** FR-TKT-05, API-11 (and NFR-SEC-02, which depends on them).
- **Not included (P3):** FR-REG-05, FR-REG-08, FR-AUTH-07, FR-AUTH-08, FR-AUTH-09, FR-TKT-09, API-15, API-16.

## 4. Counts

### Per priority

| Priority | Requirements |
|---|---|
| P1 | 32 |
| P2 | 22 |
| **Total P1 + P2** | **54** |
| NFR (no priority) | 20 |
| P3 (not in this matrix) | 8 |

### Per test level

| Test level | P1 | P2 | P1 + P2 | NFR | All |
|---|---|---|---|---|---|
| UI | 22 | 16 | 38 | 11 | 49 |
| API | 10 | 5 | 15 | 8 | 23 |
| Manual | 0 | 1 | 1 | 1 | 2 |
| **Total** | **32** | **22** | **54** | **20** | **74** |
