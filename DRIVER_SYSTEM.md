# Driver System

The driver subsystem extends the existing three-role platform (`user`, `owner`, `admin`) with a fourth actor, `driver`, without changing existing accounts, cars, bookings or payments.

## 1. Roles and access

| Actor | Role value | Dashboard | Key abilities |
|---|---|---|---|
| Admin | `admin` | `/admin` | Approve/suspend drivers, dispatch, live monitoring, SOS, all existing moderation |
| Car owner | `owner` | `/owner` | Existing studio + assign drivers to their own with-driver bookings |
| Customer | `user` | storefront | Existing renting + with-driver booking, tracking, chat, SOS, rating |
| Driver | `driver` | `/driver` | Availability, assignments, active trip, earnings, reviews, documents |

Authorization is enforced by the API, not the UI:

- `protect` validates the JWT and blocks blocked accounts.
- `authorize("driver")` restricts driver endpoints.
- `attachDriverProfile` + `requireApprovedDriver` reject unapproved or suspended drivers even if they call the raw endpoint.
- Assignment, trip, chat and location endpoints re-check booking ownership on every request.

## 2. Data model

```text
User (role: driver)
 └── DriverProfile (1:1)
      ├── licenseNumber, licenseExpiry, experienceYears, bio, languages, serviceAreas
      ├── documents[] { type, label, url, publicId, status, uploadedAt }
      ├── approvalStatus: pending | approved | rejected | suspended
      ├── isOnline, availability: offline | available | busy, currentLocation
      └── ratingAverage, ratingCount, totalTrips, completedTrips, cancelledTrips, totalEarnings

Booking
 └── DriverAssignment (many per booking over time, at most ONE active)
      └── Trip (1:1 with booking, created when a driver accepts)
            ├── status: accepted → arriving → in_progress → completed | cancelled
            ├── pickup, destination, distance, fare, driverEarnings
            └── pickupCode (hidden from the driver), pickupVerifiedAt, timestamps
```

### Why the trip lifecycle is separate from `Booking.status`

The existing booking statuses (`pending`, `confirmed`, `cancelled`, `completed`) drive payments, owner confirmation and receipts. Adding ride states there would break existing checks. Instead `Trip` owns the ride lifecycle and `Booking.status` changes only at the end (`completed`) or when the ride is cancelled. Old bookings keep working unchanged; `bookingType` defaults to `self_drive`.

## 3. Driver lifecycle

1. **Apply** (`POST /api/drivers/register`) from a customer account. Creates `DriverProfile` with `pending` approval and switches the user role to `driver`.
2. **Upload documents** (`POST /api/drivers/me/documents`, image ≤ 5 MB, Cloudinary or local data-URL fallback in development).
3. **Admin review** (`PATCH /api/admin/drivers/:driverId/approve|reject`). The driver receives a notification and realtime event.
4. **Go online** (`PATCH /api/drivers/me/availability`) only when approved.
5. **Receive assignment** → accept/decline within the 10-minute offer window.
6. **Run the trip** → verify pickup code → start → complete.
7. **Suspend/reactivate** at any time by an admin (suspension requires no active trip).

Availability rules:

- `offline` when logged out of driving or toggled off.
- `available` when online with no active trip.
- `busy` while they hold an active trip; accepting another is rejected by a partial unique index.

## 4. Assignment rules

An assignment is only created when **all** of these hold:

- Booking is `with_driver` and `confirmed`.
- Payment is completed (`paymentStatus: paid`) or a cash-on-pickup payment record exists.
- No other live assignment or trip exists for the booking.
- Driver is approved, not blocked, online and `available`, with no active trip.
- Requester is an admin, or the owner of that booking's car.

Concurrency safety:

- `DriverAssignment` has a **partial unique index** on `booking` for `offered|accepted` states.
- `Trip` has a **partial unique index** on `driver` for active states.
- Accept uses `findOneAndUpdate({ status: "offered" })`, so two concurrent accepts cannot both win; the loser gets `409`.

## 5. Trip state machine

```
accepted ──► arriving ──► in_progress ──► completed
    │            │             │
    └────────────┴─────────────┴────► cancelled (customer/driver before start, admin anytime)
```

- `in_progress` requires `pickupVerifiedAt`.
- The customer sees a 6-digit pickup code (and QR pass). The driver never receives it from the API; they enter it or scan the customer's QR with the camera, and the server compares it with `crypto.timingSafeEqual`.
- Completion marks the booking completed, credits driver earnings, marks the assignment completed, resets availability and stops location sharing.

## 6. Earnings

- `DRIVER_FEE_PER_DAY` (default 15) is added to the with-driver booking total.
- `DRIVER_SHARE_RATE` (default 0.8) is the driver's share, credited on completion.
- `/driver/earnings` shows total, per-month chart, average per ride and recent trips.
- Earnings are recorded from completed trips only.

## 7. Driver dashboard (`/driver`)

Overview · Assignments · Active trip · Live map · Messages · Earnings · Trip history · Reviews · Notifications · Profile · Documents · Settings.

## 8. API summary

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/drivers/register` | signed-in customer |
| GET/PUT | `/api/drivers/me` | driver |
| POST/DELETE | `/api/drivers/me/documents[/:documentId]` | driver |
| PATCH | `/api/drivers/me/availability` | approved driver |
| GET | `/api/drivers/dashboard` | driver |
| GET | `/api/drivers/assignments` | driver |
| POST | `/api/drivers/assignments/:id/accept` | approved driver |
| POST | `/api/drivers/assignments/:id/reject` | driver |
| PATCH | `/api/drivers/trips/:id/status` | assigned driver |
| POST | `/api/drivers/trips/:id/verify-pickup` | assigned driver |
| GET | `/api/drivers/trips` · `/earnings` · `/reviews` | driver |
| POST | `/api/drivers/reviews` | customer |
| GET | `/api/drivers/booking/:bookingId` | booking customer/owner/admin |
| GET | `/api/assignments/drivers/available` | admin/owner |
| POST | `/api/assignments` | admin/owner |
| PATCH | `/api/assignments/:id/cancel` | admin/owner |
| GET | `/api/assignments/booking/:bookingId` | customer/owner/admin |

Full request/response details: [API_DOCUMENTATION.md](./API_DOCUMENTATION.md).

## 9. Tests

`backend/scripts/test-driver-flow.mjs` creates isolated records and exercises approval, availability, double-assignment rejection, accept, pickup verification, illegal transitions, completion, earnings, chat authorization, ratings, SOS and saved locations, then cleans up. Run it against a live backend:

```powershell
cd backend
node scripts/test-driver-flow.mjs
```
