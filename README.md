# DriveEasy — Smart Car Rental & Ride Management Platform

A MERN car-rental marketplace upgraded into a four-actor rental and ride platform: customers book cars (self-drive or with a driver), owners manage their fleet and dispatch drivers, drivers run assigned trips with live GPS, and admins verify drivers and monitor operations.

The existing architecture, pages and workflows were preserved. New features extend the same Express/Mongoose API and React/Tailwind frontend.

## Four actors

| Actor | Sign in | Dashboard |
|---|---|---|
| Admin | `/admin/login` or normal login | `/admin` |
| Car owner | normal login (owner role) | `/owner` |
| Customer | normal login | storefront, `/active-trip`, `/my-bookings` |
| Driver | normal login (driver role) | `/driver` |

## What was added

- Driver applications, document uploads, admin approval/suspension, online/available/busy states.
- With-driver bookings with pickup/destination, driver fee and map selection.
- Dispatch: admin or owner assigns a driver; accept/decline; concurrency-safe single active assignment and single active trip per driver.
- Trip lifecycle with pickup-code verification, live GPS sharing (Socket.IO + Leaflet/OpenStreetMap), ETA/distance, cancellation.
- Private customer–driver chat: delivered/read receipts, typing, presence, quick replies, history, REST fallback.
- Driver dashboard (12 sections), customer active-trip experience, admin driver/dispatch/live-trip/SOS pages, owner dispatch controls.
- SOS alerts, saved locations, favourite cars, digital rental agreement, driver ratings, support-ticket triage.
- PWA manifest/service worker, dark/light themes, responsive layouts.
- LAN-first configuration: backend on `0.0.0.0`, Vite on `0.0.0.0`, IP-aware API URL, CORS for private LAN origins, optional HTTPS for GPS.

## Tech stack

React 18 · Vite · Tailwind CSS · Node.js · Express 5 · MongoDB/Mongoose · Socket.IO · Leaflet/OpenStreetMap · JWT · Cloudinary · Stripe (existing) · Chart.js · react-toastify

## Repository layout

```
backend/
  config/       db, cloudinary, origins (CORS/LAN)
  controllers/  existing + driver, assignment, trip, chat, emergency, …
  middleware/   auth, driver approval, uploads, rate limits, errors
  models/       existing + DriverProfile, DriverAssignment, Trip, Chat*, …
  realtime/     socket.js (JWT auth, rooms, rate limits)
  routes/       existing + drivers, assignments, trips, chat, …
  scripts/      migrations, smoke tests, driver-flow test
frontend/
  src/components/  existing + map, chat, trip, driver, profile extras
  src/context/     auth, theme, realtime
  src/hooks/       geolocation
  src/lib/         runtime network config, geo helpers
  src/pages/       existing + driver dashboard, active trip, admin tools
  public/          manifest, service worker, icons
```

## Quick start

Prerequisites: Node 20+, MongoDB running locally.

```powershell
# Backend
cd backend
npm install
copy .env.example .env    # then fill JWT_SECRET, MONGODB_URI, OTP/SMTP, Cloudinary, Stripe
npm run migrate:smart    # additive indexes/backfill; keeps existing data
npm run dev              # http://0.0.0.0:5000

# Frontend (second terminal)
cd frontend
npm install
copy .env.example .env
npm run dev              # http://0.0.0.0:5173
```

Create an admin (existing script): `cd backend && npm run create:admin`.

### Production-like LAN mode (recommended for phones)

```powershell
cd frontend
npm run build
cd ..\backend
npm start
```

Open `http://<HOST_IP>:5000` from every device. See [LAN_SETUP.md](./LAN_SETUP.md).

### Centralized hosting (laptop as server, friends use a URL)

```powershell
.\start-server.bat              # build if needed + start backend
.\start-server.bat --tunnel     # also start Cloudflare Tunnel
.\check-server.bat              # status, LAN URL, public URL, health
.\stop-server.bat
```

Friends only open the public URL in a browser. Nothing is installed on their devices. Full guide: [docs/CENTRALIZED_HOSTING_GUIDE.md](./docs/CENTRALIZED_HOSTING_GUIDE.md).

## Environment variables

Backend (see `backend/.env.example`): `PORT`, `HOST`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `ALLOWED_ORIGINS`, `ALLOW_LAN_ORIGINS`, `SSL_KEY`, `SSL_CERT`, `DRIVER_FEE_PER_DAY`, `DRIVER_SHARE_RATE`, Cloudinary, Stripe, SMTP/OTP, OAuth.

Frontend (see `frontend/.env.example`): `VITE_API_URL`, `VITE_SOCKET_URL`, Stripe publishable key, payment provider flags.

## Testing

```powershell
cd backend
npm test                    # unit tests (no server or database needed)
npm run test:smoke          # live API smoke tests (server running)
npm run test:driver-flow    # end-to-end driver + socket flow, cleans up after itself
npm run test:refund         # refund policy endpoint, cleans up after itself
npm run test:ui             # browser route/responsive smoke (server + built frontend)

cd ..\frontend
npm test                    # frontend library unit tests
npm run build               # compiles every route/import
npm run lint                # 0 errors expected
```

See [TESTING.md](./TESTING.md) for the latest recorded results and [docs/PROJECT_AUDIT.md](./docs/PROJECT_AUDIT.md) for the full audit.

## Security

The API is hardened by default: Helmet/CSP, CORS allowlist, NoSQL-injection and
prototype-pollution sanitising, per-IP and per-account rate limits, account
lockout, bcrypt passwords, OTP second factor, JWT issuer/audience + token-version
revocation, upload signature checks, HTTPS enforcement option and a clean
dependency audit. See [SECURITY.md](./SECURITY.md) for the production checklist
and known limitations.

## Documentation

- [SECURITY.md](./SECURITY.md) — implemented controls, production checklist and limitations
- [DRIVER_SYSTEM.md](./DRIVER_SYSTEM.md) — roles, driver lifecycle, assignment and trip rules
- [LIVE_TRACKING.md](./LIVE_TRACKING.md) — GPS/Socket.IO architecture, privacy, rate limits
- [CHAT_SYSTEM.md](./CHAT_SYSTEM.md) — messaging model, events, authorization
- [PUSH_NOTIFICATIONS.md](./PUSH_NOTIFICATIONS.md) — VAPID web push setup and flow
- [LAN_SETUP.md](./LAN_SETUP.md) — multi-device LAN, firewall, HTTPS for GPS
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — endpoints and payloads
- [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) — architecture analysis and plan
- [docs/PROJECT_AUDIT.md](./docs/PROJECT_AUDIT.md) — full feature audit with statuses and remaining limitations
- [docs/FINAL_IMPLEMENTATION_REPORT.md](./docs/FINAL_IMPLEMENTATION_REPORT.md) — what was fixed, verified test results and setup

## Deployment notes and limits

- Sandbox card/wallet payments and mock payments are disabled automatically in production (`NODE_ENV=production`), even if their flags are set. Real payments require Stripe test keys; the webhook at `/api/payments/webhook` must be registered with Stripe for reliable confirmation.

- GPS, camera QR scanning and web push require a **secure context**. `cd backend && npm run cert:lan` generates a LAN certificate containing every local IPv4; devices must trust it once (see [LAN_SETUP.md](./LAN_SETUP.md) §4). Plain HTTP LAN still offers manual location entry.
- Routing uses OSRM. `VITE_ROUTING_URL` can point at a self-hosted OSRM instance for offline LAN routing; when unreachable the app falls back to road-factored straight-line distance and ETA.
- QR pickup scanning uses the device camera with jsQR. The server still verifies the 6-digit code; the QR is only a carrier.
- Web push uses VAPID and a service worker. Keys live in `backend/.env`; push needs HTTPS plus the production build. See [PUSH_NOTIFICATIONS.md](./PUSH_NOTIFICATIONS.md).
- i18n: English and Urdu (RTL) catalogs live in `frontend/src/i18n/messages.js`. Navigation, footer, auth flows, legal pages, panel page headings, statuses and the ride/chat flow are translated; untranslated body copy falls back to English. RTL styling (text alignment, mirrored spacing and LTR inputs for email/phone/card data) is in `frontend/src/index.css`.
- PDF receipts use the browser's print-to-PDF flow on the existing receipt page.
- The PWA service worker runs in production builds only.
- One host serves the LAN deployment. ~10–30 light clients work without extra infrastructure; optional Redis-backed Socket.IO scaling and Mongo pool settings support multi-process deployments. This is not a claim of unlimited scalability.
- Recommendations are based on actual listing data (price/category/location), not fabricated AI.
