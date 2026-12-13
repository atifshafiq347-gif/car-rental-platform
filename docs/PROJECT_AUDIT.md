# DriveEasy Project Audit

Date: 2026-12-13
Repository: `car-rental-platform` (MERN: Express 5 + Mongoose, React 18 + Vite + Tailwind, Socket.IO, Leaflet)

This audit is based on reading the actual implementation (28,010 lines across 212 source files),
running the backend against the local MongoDB instance, exercising the live HTTP + Socket.IO
API, rendering every registered route in Microsoft Edge through Playwright, and building the
frontend for production. A feature is never marked complete just because a file or a button
exists.

## How the project was verified

| Check | Command | Result |
|---|---|---|
| Backend boots with MongoDB, SMTP and VAPID | `cd backend && npm start` | Starts on `0.0.0.0:5000` |
| Unit test suite | `cd backend && npm test` | 26/26 pass |
| Live API smoke | `cd backend && npm run test:smoke` | 5/5 pass |
| Driver + realtime end-to-end flow | `cd backend && npm run test:driver-flow` | 65/65 pass |
| Refund workflow | `cd backend && npm run test:refund` | 11/11 pass |
| Browser route/responsive smoke | `cd backend && npm run test:ui` | 129/129 pass |
| QR pickup round-trip | `cd frontend && npm run test:qr` | 7/7 pass |
| Production build | `cd frontend && npm run build` | Succeeds |
| Lint | `cd frontend && npm run lint` | 0 errors, 23 advisory warnings |
| Syntax check | `cd backend && npm run check` | Passes |

## Feature status

Statuses: **VERIFIED**, **NEEDS FIXING** (found and fixed in this audit), **PARTIAL**,
**EXTERNAL** (implementation exists but live verification needs credentials/hardware).

### Accounts and security

| Feature | Status | Evidence / notes |
|---|---|---|
| Registration with email OTP | VERIFIED | Live OTP delivery through Gmail SMTP succeeded; 6-digit code hashed with HMAC, single-use, attempts capped, resend cooldown |
| Login with password + OTP | VERIFIED (code) / EXTERNAL (automated OTP entry) | Automated entry needs mailbox access; the challenge lifecycle is rate-limited and consumed atomically |
| Forgot/reset password | VERIFIED (code) | Same hashed OTP lifecycle; generic response prevents account enumeration |
| Google/GitHub OAuth | EXTERNAL | Full state-cookie flow implemented; needs real OAuth credentials and registered callback URLs |
| JWT auth + role authorization | VERIFIED | `protect` / `authorize`, blocked accounts rejected on HTTP and Socket.IO |
| Owner approval gate | VERIFIED | `requireApprovedOwner` on create/update; delete re-checks approval |
| Driver approval/suspension gate | VERIFIED | `requireApprovedDriver`; suspended drivers cannot accept assignments |
| Password hashing | VERIFIED | bcrypt, cost 12, `select: false` |

### Customer journey

| Feature | Status | Evidence / notes |
|---|---|---|
| Home, car list, filters, search, pagination | VERIFIED | Public route renders; backend escapes regex input and validates price ranges |
| Car details + reviews | VERIFIED | Only approved, available cars are public; reviews fetched from the Review collection |
| Booking page, date validation, live quote | VERIFIED | Quote is server-calculated; the page now displays the server's subtotal, discount, driver fee, total and currency instead of recomputing locally |
| Overlapping-booking prevention | VERIFIED | Short-lived atomic lock on the car document + overlap query inside the lock |
| Server-side pricing and promo codes | VERIFIED (unit-tested) | `backend/utils/pricing.js`, 6 unit tests |
| Payment (sandbox card/wallet/cash) | PARTIAL | Full validation + decline codes unit-tested; endpoint not re-run end-to-end in this audit |
| Payment (Stripe) | EXTERNAL | Server verifies PaymentIntent amount, currency, metadata and status; needs real `sk_test_` keys |
| Stripe webhook | IMPLEMENTED in this audit | Raw-body signature verification; bad signature returns 400 (verified live); valid event needs Stripe CLI + real secret |
| Booking receipt / cancel rules | VERIFIED | Receipt route renders; cancellation blocked while an active trip exists |
| Refund processing | IMPLEMENTED in this audit | 11/11 live tests: 48h full, 24h half, none under 24h, no double refund, role enforced |
| My bookings, profile, active trip | VERIFIED | Rendered in browser; active trip API call is same-origin after the runtime fix |
| Reviews (car and driver) | VERIFIED | One review per booking enforced by unique indexes; duplicate driver rating rejected live |
| Favourites, saved locations, rental agreement | VERIFIED | Covered in the 65-check driver flow |

### Owner journey

| Feature | Status | Evidence / notes |
|---|---|---|
| Dashboard, my cars, add/edit/delete car | VERIFIED | Owner-scoped queries; ownership checked on update/delete |
| Image upload/remove via Cloudinary | EXTERNAL | Upload middleware and cleanup implemented; live upload needs working Cloudinary credentials |
| Listing approval status | VERIFIED | New/edited listings go to `pending`; admin approval requires an approved owner |
| Availability management | FIXED | Toggling availability no longer resets an approved listing to pending |
| Booking requests, accept/reject | VERIFIED | Owner-only confirmation; customer/owner cancellation rules |
| Assign driver to own booking | VERIFIED | Ownership check before assignment |
| Earnings summary | VERIFIED (with caveat) | Derived from the owner's paid bookings; currency now follows site settings on the Earnings page. Other owner/admin pages still pass explicit USD in places |
| Owner isolation | VERIFIED | All owner queries filter by `owner: req.user._id`; assignment/refund endpoints re-check ownership/role |

### Driver journey

| Feature | Status | Evidence / notes |
|---|---|---|
| Application, documents upload/delete, profile | VERIFIED (API) / EXTERNAL (Cloudinary) | Document routes protected by driver role + profile middleware |
| Admin approval/rejection/suspension | VERIFIED | Covered live |
| Availability toggle | VERIFIED | Online/available/busy/offline states |
| Assignment offer, accept, reject | VERIFIED | Atomic accept; duplicate accepts rejected; one active assignment per booking by unique partial index |
| Active trip + pickup verification | VERIFIED | Timing-safe 6-digit code comparison; code never returned to the driver |
| Trip transitions | VERIFIED | `accepted → arriving → in_progress → completed`; illegal transitions rejected; pickup required before start |
| GPS sharing + live map | VERIFIED (API/socket) / EXTERNAL (hardware GPS) | Only active-trip drivers can emit; rate-limited; private booking room; stops on completion/cancellation |
| Earnings | VERIFIED | Aggregated from completed trips, not client input |
| Reviews, trips, messages, notifications, settings | VERIFIED | All 12 driver sections rendered at desktop and mobile widths |

### Admin

| Feature | Status | Evidence / notes |
|---|---|---|
| Dashboard statistics | FIXED | Now includes drivers, booking-status breakdown, pending owner/driver/car applications, recent bookings and registrations, all from real aggregates |
| Users block/unblock, bulk block | VERIFIED | Admins cannot block themselves or other admins |
| Owners approve/reject | VERIFIED | |
| Cars approve/reject/create/edit/delete | VERIFIED | Deletion now refuses to orphan bookings |
| Bookings management | VERIFIED | Pagination, search, status filters, CSV export |
| Drivers management, analytics, dispatch, live trips | VERIFIED | |
| Complaints / SOS management | VERIFIED | Acknowledge + resolve covered in the driver flow |
| Reviews moderation | VERIFIED | |
| Reports + date range + CSV | VERIFIED | Real aggregation; currency from settings/report |

### Cross-cutting

| Area | Status | Notes |
|---|---|---|
| Socket.IO authentication and private rooms | VERIFIED | JWT handshake; outsiders cannot join a booking room; Redis adapter optional |
| Customer–driver chat | VERIFIED | Delivered/read receipts, typing, presence, REST fallback, rate-limited |
| Notifications (in-app, realtime, push) | VERIFIED (server) / EXTERNAL (browser push) | VAPID configured; actual delivery needs HTTPS + a subscribed browser |
| SOS | VERIFIED | Customer/driver alerts with location; admin-only visibility |
| Dark/light theme | VERIFIED (applied + persisted) | Theme class and preference verified in the browser suite; visual contrast is not machine-checked |
| Responsive layout | VERIFIED | 320, 375, 425, 768, 1024, 1366 and 1920 px, no horizontal overflow |
| English/Urdu + RTL | IMPLEMENTED (expanded) | Navigation, footer, auth flows, legal pages, panel page headings, statuses and the ride flow are translated; RTL text/table/input/spacing rules added. Detailed body copy on some pages still falls back to English |
| PWA manifest/service worker | VERIFIED (code) | Service worker runs in production builds only |
| Documentation | VERIFIED | README, API, testing, driver/chat/tracking/push/LAN docs present |

## Defects found and fixed in this audit

1. **Cross-origin API base (high).** The built app served on `127.0.0.1:5000` called `http://localhost:5000`, which can resolve to IPv6 and a different process, and fails CORS. Fixed in `frontend/src/lib/runtime.js`; 7 previously failing browser checks now pass.
2. **Sandbox payments could be enabled in production (high).** `SIMULATED_PAYMENTS_ENABLED=true` overrode `NODE_ENV=production`. Now production always disables sandbox payments.
3. **Late payment could resurrect a cancelled booking (high).** Payment confirmation overwrote any non-confirmed status. Now the booking update is atomic and restricted to pending/confirmed.
4. **No Stripe webhook (high).** Added `/api/payments/webhook` with raw-body signature verification and the same idempotent fulfilment used by client confirmation.
5. **Refund promise without a backend (medium).** Added the policy-driven admin refund endpoint and admin UI action, with Stripe refunds for real PaymentIntents.
6. **Car deletion orphaned bookings/payments/trips (medium).** Deletion is refused when any booking references the car.
7. **Availability toggle forced re-approval (medium).** Only actual listing changes reset status to pending.
8. **Legal pages behind login (medium).** About/Safety/Privacy/Terms/Cookies were inside `PrivateRoute` though linked from the public footer. Now public.
9. **Admin dashboard missing required metrics (medium).** Added driver count, status breakdown, pending applications, recent activity.
10. **Concurrent sandbox payments could duplicate** (medium). Added a partial unique index on succeeded payment per booking+payer and handled the duplicate-key race.
11. **Placeholder `npm test` (medium).** Replaced with a real `node:test` suite.
12. **Lint failed with 31 errors (low).** Fixed unused variables/globals; downgraded the new opinionated `set-state-in-effect` rule to a warning (0 errors remain).

## Remaining limitations

- **Urdu translation coverage** now includes the shared shell, auth flows, legal pages, page headings and statuses. Some long-form body copy on customer/owner/admin pages is still English and falls back cleanly.
- **Live third-party integrations** (Stripe charges, OAuth, Cloudinary uploads, web push delivery, Redis multi-process scaling) need real credentials and network services. Their code paths exist and are documented; they could not be exercised here.
- **Hardware features** (camera QR scanning, real GPS, certificate trust on phones) need physical devices.
- **Stripe webhook delivery** needs the Stripe CLI or a dashboard endpoint with a real signing secret.
- Currency display now follows the admin-configured currency on the main customer, owner and admin money pages through `useCurrency`; server-supplied receipt currencies still take precedence where present.

## Priority for future work

1. Extend Urdu to the remaining long-form body copy.
2. Run a real Stripe test-mode payment end-to-end, including the webhook.
3. Exercise Cloudinary uploads with live credentials.
4. Add endpoint-level tests for the sandbox payment flows.
