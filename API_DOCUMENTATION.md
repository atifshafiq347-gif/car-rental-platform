# API Documentation

Base URL: `http://<host>:5000/api` (same host on every LAN device).

- **Auth:** `Authorization: Bearer <JWT>` unless marked public.
- **Errors:** `{ "status": "ERROR", "message": "..." }` with 400/401/403/404/409/410/429/500.
- **Success:** `{ "status": "SUCCESS", ... }`.
- Roles: `user` (customer), `owner`, `admin`, `driver`.

---

## Health

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/health` | public | `{ status: "OK", host }` |

---

## Authentication (existing, unchanged)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/auth/register/request-otp` | public | Email OTP for registration |
| POST | `/auth/register/verify-otp` | public | Verify OTP, create account, return JWT |
| POST | `/auth/login/request-otp` | public | Password check + login OTP |
| POST | `/auth/login/verify-otp` | public | Verify OTP, return JWT |
| POST | `/auth/otp/resend` | public | Resend an OTP challenge |
| POST | `/auth/forgot-password` | public | Request reset OTP |
| POST | `/auth/reset-password` | public | Reset with OTP |
| GET | `/auth/google`, `/auth/github` + `/callback` | public | OAuth flows |
| GET | `/auth/me` | any role | Current user |
| POST | `/auth/logout` | any role | Revokes all tokens for the account (`tokenVersion`) |
| PUT | `/auth/profile` | any role | Update name/email/phone/address |
| POST | `/auth/avatar` | any role | Multipart `avatar` image |
| PUT | `/auth/change-password` | any role | `{ oldPassword, newPassword }` → returns a fresh JWT (older sessions are revoked) |

Auth endpoints are rate-limited per IP. After repeated wrong passwords the
account is locked temporarily (`429 ACCOUNT_LOCKED`). Tokens are HS256 JWTs with
fixed issuer/audience; a password change or reset revokes every older token.

Driver accounts use the same login. The role returned by `/auth/me` is `driver` after an application is created.

---

## Cars (existing, unchanged)

| Method | Path | Access |
|---|---|---|
| GET | `/cars` | public (filters, pagination) |
| GET | `/cars/:id` | public |
| GET | `/cars/my-cars` | owner |
| POST / PUT / DELETE | `/cars[/:id]` | owner (approved) / admin for delete |
| PUT | `/cars/:id/approve` · `/reject` | admin |

---

## Bookings

Existing fields keep working. New optional fields: `bookingType` (`self_drive` default | `with_driver`), `pickupPoint`, `destinationPoint`, `driverFee`.

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/bookings/estimate` | user | Price breakdown without creating a booking |
| POST | `/bookings` | user | Create booking (atomic overlap lock) |
| GET | `/bookings/my-bookings` | user | Own bookings + driver info |
| GET | `/bookings/owner-bookings` | owner | Bookings for own cars + `activeAssignment` |
| GET | `/bookings` | admin | All bookings |
| PUT | `/bookings/:id/status` | booking customer, owner, admin rules | `confirmed` (owner), `cancelled`, `completed` (owner after end date) |

### POST `/bookings/estimate`

```json
{ "carId": "…", "startDate": "2026-12-20", "endDate": "2026-12-23", "bookingType": "with_driver", "promoCode": "DRIVE10" }
```

```json
{ "status": "SUCCESS", "quote": { "totalDays": 3, "pricePerDay": 50, "driverFeePerDay": 15, "driverFee": 45, "discountAmount": 15, "subtotal": 150, "totalPrice": 180, "currency": "USD", "availableForDates": true, "bookingType": "with_driver" } }
```

### POST `/bookings`

Same as before plus:

```json
{
  "carId": "…", "startDate": "2026-12-20", "endDate": "2026-12-23",
  "pickupLocation": "Airport", "dropoffLocation": "Hotel",
  "pickupPoint": { "address": "Airport", "lat": 31.52, "lng": 74.35 },
  "destinationPoint": { "address": "Hotel", "lat": 31.58, "lng": 74.42 },
  "bookingType": "with_driver", "promoCode": "DRIVE10"
}
```

`with_driver` requires pickup and destination. The driver fee is added server-side; clients cannot set it.

---

## Drivers

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/drivers/register` | user | Create driver application (role becomes `driver`) |
| GET | `/drivers/me` | driver | Profile + user summary |
| PUT | `/drivers/me` | driver | Update license/experience/bio/languages/service areas |
| POST | `/drivers/me/documents` | driver | Multipart `document` image + `type`, `label` |
| DELETE | `/drivers/me/documents/:documentId` | driver | Remove a document |
| PATCH | `/drivers/me/availability` | approved driver | `{ isOnline: true|false }` |
| GET | `/drivers/dashboard` | driver | Stats, active trip, earnings, pending offers, reviews |
| GET | `/drivers/assignments` | driver | Open/accepted offers + history |
| POST | `/drivers/assignments/:id/accept` | approved driver | Accept and create trip + chat |
| POST | `/drivers/assignments/:id/reject` | driver | `{ reason }` |
| PATCH | `/drivers/trips/:id/status` | assigned driver | `arriving`, `in_progress` (needs pickup verified), `completed` |
| POST | `/drivers/trips/:id/verify-pickup` | assigned driver | `{ code }` 6 digits, rate limited |
| GET | `/drivers/trips` | driver | Completed/cancelled history, paginated |
| GET | `/drivers/earnings` | driver | Totals + last six months + recent rides |
| GET | `/drivers/reviews` | driver | Ratings received |
| POST | `/drivers/reviews` | user | `{ bookingId, rating 1-5, comment }` after a completed ride |
| GET | `/drivers/booking/:bookingId` | customer/owner/admin | Assigned driver's public profile |

Driver application:

```json
{ "licenseNumber": "LHR-123456", "licenseExpiry": "2028-01-01", "experienceYears": 4, "languages": ["English"], "serviceAreas": ["Lahore"], "bio": "…" }
```

Availability response: `{ "status": "SUCCESS", "availability": "available", "isOnline": true }`.

---

## Assignments (dispatch)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/assignments/drivers/available` | admin, owner | Approved, online, available drivers |
| GET | `/assignments/booking/:bookingId` | customer, owner, admin | Active assignment (customer sees driver only after acceptance) |
| POST | `/assignments` | admin, owner | `{ bookingId, driverId, note? }` — owner only for own cars |
| PATCH | `/assignments/:id/cancel` | admin, owner | Cancel an offered/accepted assignment |

`POST /assignments` is rejected with 409 when the booking is not `with_driver` + `confirmed`, unpaid (unless cash), already assigned, or the driver is unapproved/unavailable/on a trip.

---

## Trips

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/trips/active` | customer/driver/owner | Current active trip (role-scoped) |
| GET | `/trips/booking/:bookingId` | trip participants/admin | Trip details; pickup code only for the customer |
| GET | `/trips/:id/location` | trip participants/admin | Last location + short trail + sharing state |
| POST | `/trips/:id/location` | assigned driver | REST location fallback (1 / 3 s) |
| GET | `/trips/:id/driver` | trip participants/admin | Driver profile |
| POST | `/trips/:id/cancel` | customer/driver (before start), admin | `{ reason }` |

Trip statuses: `assigned`, `accepted`, `arriving`, `in_progress`, `completed`, `cancelled`.

---

## Chat

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/chat/conversations` | customer/driver | Threads with unread counts |
| GET | `/chat/booking/:bookingId` | customer/assigned driver | History (limit, before cursor) |
| POST | `/chat/booking/:bookingId/messages` | customer/assigned driver | REST send fallback |
| PATCH | `/chat/booking/:bookingId/read` | customer/assigned driver | Mark incoming messages read |

Socket events: see [CHAT_SYSTEM.md](./CHAT_SYSTEM.md).

---

## Saved locations, favourites, agreements

| Method | Path | Access | Description |
|---|---|---|---|
| GET/POST | `/saved-locations` | any signed-in user | List / create `{ label, address, lat?, lng? }` |
| DELETE | `/saved-locations/:id` | owner of the location | Remove |
| GET | `/favourites` | signed-in user | Favourite cars |
| POST/DELETE | `/favourites/:carId` | signed-in user | Add/remove |
| GET | `/agreements/:bookingId` | booking customer | Agreement + booking summary |
| POST | `/agreements/:bookingId` | booking customer | `{ signerName, acceptedTerms: true }` |

---

## Emergency SOS

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/emergency` | customer/driver/owner | `{ bookingId?, tripId?, message?, lat?, lng?, address? }` |
| GET | `/emergency/mine` | signed-in user | Own recent alerts |
| GET | `/emergency` | admin | All alerts (`?status=open`) |
| PATCH | `/emergency/:id` | admin | `{ status: "acknowledged"|"resolved", adminNotes }` |

Admins receive a realtime `emergency:new` event on the live socket.

---

## Payments

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/payments/config` | user | Which checkout provider the UI should render |
| POST | `/payments/create-intent` | user | Stripe PaymentIntent for the server-calculated booking total |
| POST | `/payments/confirm` | user | Verifies the PaymentIntent with Stripe before marking the booking paid |
| POST | `/payments/webhook` | Stripe (public endpoint) | Signed `payment_intent.succeeded` events; raw body + signature verification |
| POST | `/payments/process-card` | user (rate limited) | Sandbox card processor (Luhn, expiry, CVC, decline codes, idempotent) |
| POST | `/payments/process-method` | user (rate limited) | Sandbox JazzCash/Easypaisa wallet and cash on pickup |
| POST | `/payments/mock-confirm` | user (dev only) | Disabled unless `NODE_ENV !== production` and `MOCK_PAYMENTS_ENABLED=true` |
| GET | `/payments/history` | user | The signed-in customer's payments |

Amounts and currencies are always read from the booking on the server. Sandbox payments are disabled in production, even if a flag is set. With-driver bookings include the driver fee in `booking.totalPrice`, so the same payment flow charges it.

---

## Refunds

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/admin/bookings/:id/refund` | admin | Refunds a cancelled, paid booking. Amount is computed from the policy: full ≥48h before pickup, 50% ≥24h, none under 24h. Real Stripe refunds are issued when the payment has a `pi_...` PaymentIntent; sandbox payments are recorded without moving money. |

The response includes `{ refund: { amount, currency, policyRate, provider, reference, paymentStatus } }`. A booking is marked `paymentStatus: "refunded"` only after a full refund; partial refunds leave it `paid` and update the Payment to `partially_refunded`.

---

## Notifications (existing model, extended types)

| Method | Path | Access |
|---|---|---|
| GET | `/notifications` | signed-in user |
| PATCH | `/notifications/read-all` | signed-in user |
| PATCH | `/notifications/:id/read` | signed-in user |
| GET | `/notifications/push/config` | signed-in user — `{ enabled, publicKey }` |
| POST | `/notifications/push/subscribe` | signed-in user — `{ subscription }` |
| DELETE | `/notifications/push/subscribe` | signed-in user — `{ endpoint }` |

New types: `driver_approval`, `driver_assignment`, `driver_decision`, `trip_update`, `chat_message`, `emergency`.

---

## Reviews, support, settings (existing, extended)

| Method | Path | Access |
|---|---|---|
| GET | `/reviews/:carId` | public |
| POST | `/reviews` | user |
| DELETE | `/reviews/:id` | author/admin rules |
| POST | `/support` | public |
| GET | `/support` | admin |
| PATCH | `/support/:id` | admin `{ status }` |
| GET | `/settings` | public |

---

## Admin driver management

| Method | Path | Description |
|---|---|---|
| GET | `/admin/drivers` | Page + filters `status`, `availability`, `online`, `search` |
| GET | `/admin/drivers/analytics` | Counts, trip totals, earnings, top drivers, average rating |
| GET | `/admin/drivers/performance` | Per-driver completed/cancelled/earnings/rating |
| GET | `/admin/drivers/:driverId` | Profile, documents, recent trips/assignments/reviews |
| PATCH | `/admin/drivers/:driverId/approve` · `/reject` · `/suspend` · `/reactivate` | Approval control |
| GET | `/admin/driver-bookings` | With-driver bookings + active assignment |
| GET | `/admin/live-trips` | Active trips for the live map |

All `/admin/*` routes require an admin JWT.

---

## Admin dashboard, bookings and reports

| Method | Path | Description |
|---|---|---|
| GET | `/admin/dashboard` | Real aggregates: users, owners, drivers, cars, bookings, `bookingsByStatus`, revenue, `pendingApplications` (owners/drivers/cars), `recentBookings`, `recentUsers`, top cars |
| GET | `/admin/revenue-chart` | Last six months of revenue and booking volume |
| GET | `/admin/reports` | `?startDate=&endDate=&type=revenue|bookings|users|cars` month-bucketed report |
| GET | `/admin/bookings` | Paginated bookings with `status` and `search` filters |
| PATCH | `/admin/bookings/:id/status` | `{ status: "confirmed"|"cancelled"|"completed" }` with state checks |
| POST | `/admin/bookings/:id/refund` | Policy-based refund (see Refunds) |
| GET | `/admin/users` · `/admin/owners` · `/admin/cars` | Paginated management lists |
| PATCH | `/admin/users/:userId/block` · `/unblock` | Block or restore an account |
| PATCH | `/admin/users/block` | Bulk `{ userIds, blocked }` (never admins) |
| PATCH | `/admin/owners/:ownerId/approve` · `/reject` | Owner application decisions |
| GET/PUT | `/admin/settings` | Site name, support contact and display currency |
| GET | `/admin/security-events` | Recent redacted security events (auth failures, lockouts, rate limits, webhook failures, admin actions) |

---

## Socket.IO

Endpoint: `ws(s)://<host>:5000/socket.io`, JWT in `auth.token`.

Client → server: `booking:join`, `booking:leave`, `location:update`, `chat:send`, `chat:typing`, `chat:read`.
Server → client: `trip:update`, `driver:assigned`, `location:update`, `location:sharing_stopped`, `chat:message`, `chat:typing`, `chat:read`, `chat:presence`, `chat:notify`, `notification:new`, `assignment:offered`, `assignment:accepted`, `assignment:rejected`, `assignment:cancelled`, `driver:approval`, `driver:location` (admin), `emergency:new` (admin).

Acknowledgements return `{ ok: true, ... }` or `{ ok: false, error: "FORBIDDEN" | "RATE_LIMITED" | "INVALID_MESSAGE" | ... }`.

Chat events (`chat:message`, `chat:typing`, `chat:read`, `chat:presence`) are delivered to a private chat room joined only by the booking's customer and current driver. Owners and admins can join the booking room for trip/location data but never receive private chat events.
