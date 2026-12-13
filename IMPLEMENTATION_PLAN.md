# Smart Car Rental & Ride Management — Implementation Plan

## 1. Existing architecture (Phase 1 findings)

| Layer | Current state |
|---|---|
| Frontend | React 18 + Vite 8 + Tailwind 3, React Router 7, axios, Chart.js, Stripe Elements, react-toastify |
| Backend | Node.js + Express 5 (ESM), Mongoose 9, JWT, bcrypt, Multer + Cloudinary, Stripe, Nodemailer |
| Database | MongoDB (`car_rental_platform`) |
| Roles | `user` (customer), `owner`, `admin` |
| Auth | JWT Bearer tokens, OTP email verification, OAuth callback, owner approval middleware |
| Booking | Car + date range, overlap lock on Car document, promo codes, status `pending → confirmed → cancelled/completed`, payment status |
| Payments | Stripe intents + sandbox card simulator + mock/manual methods |
| Notifications | MongoDB Notification documents + realtime Socket.IO delivery + optional web push |
| Dashboards | Admin (`PanelShell` variant admin), Owner (`PanelShell` variant owner), Customer pages |
| UI | Premium Tailwind design system, dark/light themes, responsive panel shell |
| Realtime | Socket.IO (JWT-authenticated, private booking rooms, optional Redis adapter) |

## 2. Compatibility strategy (no breaking changes)

- Keep `user`, `owner`, `admin` roles and all existing endpoints untouched.
- Add `driver` as a fourth value in the `User.role` enum. Existing customers may be upgraded to drivers through a driver application without changing their account.
- Keep `Booking.status` enum (`pending|confirmed|cancelled|completed`) so existing dashboards/payments keep working. The driver-trip lifecycle is tracked in the new `Trip` model and `DriverAssignment` model.
- `Booking` gains optional fields only (`bookingType`, `driver`, `driverFee`, coordinates). Old documents read with defaults (`self_drive`).
- Notifications keep the same model; new types are appended to the enum.
- No existing route, controller or UI flow is removed.

## 3. New data models

| Model | Purpose | Key indexes / policies |
|---|---|---|
| `DriverProfile` | License, documents, approval, availability, rating, earnings aggregates, last known location | unique `user`; `availability + isOnline` |
| `DriverAssignment` | Offer/accept/reject lifecycle between booking and driver | unique partial index on `booking` for active states; `driver + status` |
| `Trip` | Ride lifecycle for with-driver bookings | unique `booking`; `driver + status`; pickup verification code |
| `ChatConversation` | One private conversation per booking | unique `booking` |
| `ChatMessage` | Persisted chat messages with delivered/read state | `conversation + createdAt` |
| `LocationUpdate` | GPS history for active trips | TTL 24 h on `createdAt`; `booking + createdAt` |
| `EmergencyAlert` | SOS events with location and resolution state | `status + createdAt` |
| `SavedLocation` | Customer favourite locations | `user + label` |
| `RentalAgreement` | Digital agreement acceptance | unique `booking` |

## 4. Backend modules to add

- `realtime/socket.js` — authenticated Socket.IO server, user rooms, booking rooms, rate limiting, chat/location/assignment events.
- `controllers/driverController.js` — registration, profile, documents, availability, dashboard, assignments, earnings, history, reviews.
- `controllers/tripController.js` — active trip, status transitions, pickup verification, completion, customer view.
- `controllers/chatController.js` / `locationController.js` / `emergencyController.js` / `savedLocationController.js`.
- `controllers/adminDriverController.js` — approve/reject/suspend/reactivate drivers, analytics, live trips, manual assignment.
- Extend `bookingController` with `with_driver` pricing and destination coordinates.
- Extend `adminController` dashboard stats with driver metrics.
- `middleware/driverMiddleware.js` — approved + unsuspended driver checks.
- `middleware/validate.js` light validators for coordinates/messages.

## 5. Realtime design

- Socket authentication via JWT in `handshake.auth.token`; unauthenticated sockets are rejected.
- Every socket joins `user:<id>`; booking rooms joined only after a server-side authorization check (assigned driver, booking customer, owner of car, admin).
- Events: assignment offered/accepted/rejected, trip status, chat send/delivered/read/typing, driver location, emergency alert.
- Location rate limit: 1 update / 3 s per driver; chat: 8 messages / 10 s; payload size and coordinate validation.
- Location sharing stops when trip completes/cancels (server stops rebroadcasting and clears latest location; TTL removes history).

## 6. Frontend modules to add

- `DriverLayout` + 12 driver-dashboard sections using `PanelShell` variant `driver`.
- Customer `ActiveTrip` page: Leaflet map, driver card, chat, SOS, trip timeline.
- `ChatPanel`, `MapView`, `DriverCard`, `TripStatusStepper`, `SosButton` shared components.
- Admin `Drivers`, `DriverAssignments`, `LiveTrips`, `Complaints` pages.
- Owner: driver column and assign-driver action for with-driver bookings.
- Booking flow: self-drive vs with-driver, pickup/destination, estimated driver fee.
- PWA manifest + service worker, saved locations, favourites, digital agreement, QR pickup code.

## 7. LAN deployment

- Backend listens on `0.0.0.0`; CORS allows configured origins plus private-LAN origins in development.
- Vite dev server `host: 0.0.0.0`, `port: 5173`.
- Frontend derives the API host from `window.location.hostname` when `VITE_API_URL` is not set, so phones/tablets use the host laptop's IP automatically.
- Production-like mode: backend serves `frontend/dist` on the same origin (port 5000), Socket.IO shares the origin.
- HTTPS for GPS: optional `SSL_KEY`/`SSL_CERT` env; docs explain mkcert and certificate installation; manual location selection is the fallback when geolocation is unavailable.

## 8. Verification

- Backend: `node --check` on every changed file, model/unit tests with `node:test`, extended API smoke test.
- Frontend: `npm run build` (compiles every route/import), targeted manual review of responsive classes.
- LAN: documented multi-device procedure; socket connection handling with reconnection/heartbeat.

## 9. Post-implementation audit (2026-12-13)

A full audit was run against the completed codebase. It confirmed the plan above is
implemented and repaired 12 defects (frontend API origin resolution, production payment
gating, late-payment booking state, missing Stripe webhook, refunds, car-deletion integrity,
approval reset on availability edits, public legal pages, admin dashboard metrics, payment
concurrency, the placeholder test command and lint errors).

- Current verified results: [TESTING.md](./TESTING.md)
- Full feature matrix and remaining limitations: [docs/PROJECT_AUDIT.md](./docs/PROJECT_AUDIT.md)
- Fixes, API/database changes and setup: [docs/FINAL_IMPLEMENTATION_REPORT.md](./docs/FINAL_IMPLEMENTATION_REPORT.md)
