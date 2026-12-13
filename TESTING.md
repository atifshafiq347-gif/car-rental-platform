# Testing

Recorded results from the working tree on 2026-12-13. Re-run the commands after changes.

## Summary

| Suite | Command | Result |
|---|---|---|
| Backend unit tests | `cd backend && npm test` | **26/26 pass** |
| Backend syntax | `cd backend && npm run check` | **Passes** |
| Existing API smoke | `cd backend && npm run test:smoke` | **5/5 pass** |
| Driver + realtime flow | `cd backend && npm run test:driver-flow` | **65/65 pass** |
| Refund flow | `cd backend && npm run test:refund` | **11/11 pass** |
| Frontend browser smoke | `cd backend && npm run test:ui` | **129/129 pass** |
| QR camera round-trip | `cd frontend && npm run test:qr` | **7/7 pass** |
| Frontend unit tests | `cd frontend && npm test` | **4/4 pass** |
| Frontend lint | `cd frontend && npm run lint` | **0 errors**, 23 advisory warnings |
| Production build | `cd frontend && npm run build` | **Build succeeds** |
| LAN HTTPS | `npm run cert:lan` + HTTPS server + `curl -k` | **Certificate generated, HTTPS health check OK** |
| Redis adapter failover | Server started with unreachable `REDIS_URL` | **Starts single-process with a warning** |
| Database migration | `cd backend && npm run migrate:smart` | **Runs; existing data preserved** |

The live suites need the backend running on `:5000` with MongoDB. The unit suite needs neither a
server nor a database connection.

## 1. Backend unit tests (`backend/tests/`)

Pure logic that does not need a running server or database:

- **Pricing** (`utils/pricing.js`): day multiplication, per-day driver fee, promo discounts applied to the rental subtotal only, unknown promos, two-decimal rounding, negative input rejection, partial-day rounding.
- **Card sandbox** (`utils/cardSimulator.js`): Luhn checksum, brand detection, field-level validation errors, documented decline cards, last-four masking.
- **Models**: User email/password/role validation, Booking required fields and status enums, Payment currency, Car price bounds.
- **Origins** (`config/origins.js`): URL normalisation, private-LAN detection, explicit allow-list and `ALLOW_LAN_ORIGINS=false`.
- **OTP** (`utils/otp.js`): six-digit generation, deterministic HMAC hashes, constant-time matching, E.164 phone validation, email masking.

## 2. Existing API smoke (`backend/scripts/smoke-test.mjs`)

Health endpoint, public car listing, invalid login rejection, retired password-only login, anonymous admin protection.

## 3. Driver and realtime flow (`backend/scripts/test-driver-flow.mjs`)

Creates isolated users, a driver profile, car and with-driver booking, drives the real HTTP + Socket.IO API, then removes everything. Covered:

- With-driver estimate includes the driver fee; self-drive keeps it at zero.
- Booking creation, admin driver approval, driver going online, owner seeing available drivers.
- Admin offers an assignment; duplicate assignment rejected (409).
- Customer cannot accept an assignment; driver accepts; second accept rejected.
- Pickup code visible only to the customer; unrelated customers rejected.
- JWT socket authentication, anonymous rejection, private room authorization.
- Socket chat delivery, driver GPS broadcast, rate limiting and role checks.
- Wrong pickup code rejected; correct code verified.
- Illegal status transition rejected; `arriving → in_progress → completed` works.
- Booking completed and driver earnings recorded.
- Chat REST authorization, driver rating and duplicate rejection.
- SOS visible to admin, acknowledged and resolved.
- Saved locations, favourites, rental agreement, support ticket, push subscription lifecycle.
- Admin analytics respond; driver cannot access admin live trips.

## 4. Refund flow (`backend/scripts/test-refund-flow.mjs`)

Creates a cancelled paid booking and a sandbox payment, then calls the real admin endpoint:

- Full refund 48h+ before pickup (100%).
- Half refund between 24h and 48h (50%, payment `partially_refunded`, booking stays `paid`).
- No refund under 24h.
- A refund cannot be processed twice.
- Confirmed (non-cancelled) bookings cannot be refunded.
- A customer cannot call the admin refund endpoint (403).

## 5. Frontend browser smoke (`backend/scripts/test-ui-smoke.mjs`)

Launches locally installed Edge with `playwright-core` (no browser download), injects a valid
session and renders routes against the production build. It asserts that the page mounts without
uncaught errors or failed `/api` requests, shows the expected content, and has no horizontal
overflow.

- **Public routes without a session:** home, car list, login, register, forgot password, contact, about, safety, privacy, terms, cookies, admin login and the 404 page. (Legal pages were previously behind `PrivateRoute` and redirected to login; that was fixed.)
- **Customer:** home, car list, car detail, booking page, booking receipt, payment page, cancel page, active trip, bookings, profile, driver application.
- **Driver:** all 12 dashboard sections.
- **Admin:** dashboard, drivers, dispatch, live trips, complaints, bookings, users, owners, cars, reviews, reports.
- **Owner:** dashboard, booking requests, add car, edit car.
- **Responsive:** driver overview and active trip at **320, 375 and 425 px**; admin drivers at **768 px**; admin dashboard at **1024 px**; customer home at **1920 px**; all desktop routes at **1366 px**.
- **Urdu locale:** translated driver navigation renders at 375 px with `lang="ur"`, `dir="rtl"` and no horizontal overflow.
- **Dark theme:** a saved `dark` preference applies `class="dark"` / `data-theme="dark"` and persists in localStorage.

## 6. QR scanning round-trip (`frontend/scripts/test-qr-roundtrip.mjs`)

Generates the customer pickup QR with `qrcode`, decodes the PNG with the same `jsQR` engine the
camera scanner uses, and verifies the parser extracts the code and booking. Also checks the plain
code fallback and rejects foreign QR payloads. Camera hardware is not exercised in Node.

## 7. LAN HTTPS

`npm run cert:lan` generates `backend/certs/lan-key.pem` + `lan-cert.pem` containing localhost and
every LAN IPv4. An HTTPS instance started with `SSL_KEY`/`SSL_CERT` returned
`{"status":"OK"}` over `curl -k https://127.0.0.1:5443/api/health`. Devices still need to trust
the certificate (see LAN_SETUP.md). The certificate directory is git-ignored.

## 8. Redis adapter failover

Starting the server with `REDIS_URL=redis://127.0.0.1:6399` (no Redis) logs
`Redis adapter disabled ... Continuing with a single process` and the health endpoint still
responds. With a real Redis the adapter is shared across processes (not exercised here because
Redis is not installed on this machine).

## 9. Manual/LAN checklist

Live multi-device behaviour (GPS on phones, simultaneous clients, certificate trust, camera
scanning, real push delivery) must be verified on real hardware following
[LAN_SETUP.md](./LAN_SETUP.md) §5. The automated suites cover API, sockets, rooms, authorization,
QR encoding/decoding and layout, but not physical hardware or OS certificate stores.

## 10. Frontend unit tests (`frontend/tests/lib.test.js`)

`cd frontend && npm test` covers the pickup-QR parser (payload round-trip, plain and embedded six-digit codes, foreign/malformed payload rejection) and the shared formatters (money in USD/PKR, invalid dates, initials). **4/4 pass.**

## 11. Centralized hosting

Verified on the host laptop:

- `node backend/scripts/server-manager.mjs start` starts the backend detached, waits for health, and prints local, Wi-Fi and public URLs.
- A second `start` reports `Server already running (PID …)` and does not spawn a duplicate.
- `status` reports backend, tunnel, public URL, health (`200 {"status":"OK",...}`) and MongoDB reachability.
- SPA deep links (`/cars`, `/admin/server`) return `200 text/html`; a missing `/assets/*.js` returns `404` instead of the HTML shell.
- `http://10.71.197.182:5000/api/health` and the app root return `200` through the machine's LAN address (proves `0.0.0.0` binding; a second physical device was not available).
- `stop` requests a graceful shutdown; the log shows `manager request received: shutting down gracefully…`, the process exits and the PID file is removed.
- `npm run backup` exported every collection to JSONL with per-collection counts.
- `GET /api/admin/server-status` returns uptime, memory, database, realtime presence, frontend build, LAN/public URLs, tunnel state and redacted errors; an anonymous request gets `401`; the response contains no secret-like values.
- `cloudflared` 2026.12.0 is installed at `C:\Program Files (x86)\cloudflared\cloudflared.exe` (the manager finds it even when PATH is stale).
- A quick tunnel was successfully established once: `https://mesh-parks-trade-hollow.trycloudflare.com`. Through it, `/api/health` returned `200` with `database: connected`, the app root returned the HTML shell and `/cars` survived a deep-link refresh.
- Browser asset loading through the tunnel initially failed with `500` because the CORS policy errored on the public `Origin`. The policy now omits CORS headers for unknown origins instead of failing the request, and allows the active quick-tunnel URL. Verified locally by simulating a public origin: a foreign-origin `POST` returns `401` (credential check) instead of `500`, and asset requests return `200`.
- The named-tunnel token supplied for `85d1e226-c7e8-4bde-8d25-f8e689ba8540` was rejected by Cloudflare with `Unauthorized: Invalid tunnel secret`; it was removed from `.env`. The supplied `https://driveeasy.trycloudflare.com` URL does not route (a quick tunnel cannot be assigned a chosen hostname), so `PUBLIC_URL` was cleared until a real named-tunnel hostname exists.
- Later quick-tunnel attempts failed at Cloudflare's provisioning API (`api.trycloudflare.com` timeout), so a public URL is currently unavailable.

Blocked by external configuration (not verified): the persistent public URL, remote access from another laptop/phone, and OAuth/Stripe callbacks on a public domain. These need a valid Cloudflare tunnel token or a successful quick tunnel, and a second device.

## Known test gaps

- Actual browser push delivery requires a subscribed HTTPS browser; the server-side subscription lifecycle is tested instead.
- Camera permission and real GPS are hardware/browser features that cannot run headless.
- Real Stripe charges and webhook delivery need live test keys and the Stripe CLI. The webhook's invalid-signature path was verified live (400); sandbox payment endpoints are unit-tested but not re-run end-to-end.
- OAuth sign-in and Cloudinary uploads need external credentials.
