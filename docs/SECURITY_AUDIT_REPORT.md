# DriveEasy Security Audit Report

**Date:** 2026-12-13
**Scope:** full repository (`backend`, `frontend`, deployment and CI configuration)
**Method:** manual code review of routes, controllers, middleware, models,
Socket.IO handlers and React pages; source inspection of Socket.IO internals;
dependency audit; secret scans of the working tree and git history; runtime
authorization tests against a throw-away MongoDB database; live checks of
headers, CORS, rate limiting and sanitisation on a locally started API.
**References:** OWASP ASVS / OWASP Web Security Testing Guide (manual mapping).

> No finding below is reported without a code location or test result. Items
> that need a deployment action or a browser/socket runtime check are marked as
> such. This report does not claim the application is unhackable.

## Severity summary

| Severity | Found | Fixed in code | Requires external action / accepted |
|---|---|---|---|
| Critical | 2 | 2 | 1 deployment secret rotation |
| High | 3 | 3 | 1 credential rotation |
| Medium | 8 | 5 | 3 accepted/documented |
| Low | 14 | 10 | 4 accepted/documented |

Status legend:

- **Verified (test):** an automated test or runtime check was executed and passed.
- **Fixed, code-verified:** the fix is implemented and reviewed, but no exploit
  test exists for that exact path.
- **Accepted:** documented risk with a rationale.
- **Deployment action:** cannot be changed from the repository.

---

## Critical

### CR-01 Placeholder JWT signing secret
- **Severity:** Critical
- **Affected file:** `backend/.env` (local), backend hosting environment
- **Root cause:** `JWT_SECRET` still had the `.env.example` placeholder value
  `replace_with_a_long_random_secret`. The old server happily started with it.
- **Impact:** anyone who knows the public placeholder can forge tokens for any
  user id, including admins. Complete account takeover.
- **Recommended fix:** generate a 32+ character random secret per environment,
  rotate it, and refuse to start with a placeholder.
- **Actual fix:** `config/validateEnv.js` now rejects missing, short, weak or
  placeholder JWT secrets at startup; the local `.env` value was replaced with
  a 96-character random value (never printed). CI secrets were replaced with
  CI-only random values.
- **Verification:** `validateEnv` unit test passes; `npm run test:security` and
  the local API start with the new secret. Deployment still needs the same
  variable updated in the hosting provider.

### CR-02 Vulnerable MongoDB driver (critical advisory)
- **Severity:** Critical (npm audit)
- **Affected file:** `backend/package-lock.json` (`mongoose` → `mongodb`)
- **Root cause:** `mongoose@9.11.4` pulled `mongodb@7.7.0`, affected by
  GHSA-qmhq-mh7j-xr7c, GHSA-77w5-j825-v4qm and GHSA-c5cf-gf4q-92vj (SRV
  redirect, cross-user reply exposure, OIDC host confusion).
- **Impact:** possible database traffic redirection or cross-user reply
  disclosure depending on deployment features in use.
- **Recommended fix:** update within the existing major range and re-test.
- **Actual fix:** `npm update mongoose` → `mongoose@9.13.4` (`mongodb@7.9.1`).
- **Verification:** `npm audit --omit=dev --registry=https://registry.npmjs.org`
  → `found 0 vulnerabilities`; backend 35/35 tests pass.

---

## High

### HI-01 Stored DOM XSS through Leaflet tooltip
- **Severity:** High (MITRE-style stored XSS; execution limited by CSP)
- **Affected file:** `frontend/src/components/map/MapView.jsx` (tooltip path),
  fed by `frontend/src/pages/admin/AdminLiveTrips.jsx` with driver and car names.
- **Root cause:** the popup escaped its string, but `bindTooltip(marker.label)`
  passed a raw string. Leaflet sets string tooltip content with `innerHTML`.
- **Impact:** a driver (or owner for car names) could store HTML/JS in their
  name; an admin opening Live Trips would execute it in the admin origin. With
  the JWT in localStorage this could become admin account takeover.
- **Recommended fix:** never pass user strings to Leaflet as HTML.
- **Actual fix:** popup and tooltip now receive a DOM node whose `textContent`
  is set with the value.
- **Verification:** frontend lint and production build pass. Browser-level
  exploit execution was not reproduced; the production CSP
  (`script-src 'self' https://js.stripe.com`) also blocks inline script.

### HI-02 Cloudflare Tunnel token committed in git history
- **Severity:** High
- **Affected file:** `backend/.env.example` in both repository commits
- **Root cause:** a real-looking tunnel token was pasted into an example file.
- **Impact:** anyone with repository access (or a leak of it) can use the token
  to operate the tunnel.
- **Recommended fix:** rotate the token in Cloudflare and never commit it.
- **Actual fix:** the value is replaced with `your_tunnel_token_here`. The old
  token remains in git history and **must be rotated**.
- **Verification:** history scan (`git grep` over both commits) found the pattern
  only in `backend/.env.example`; a fresh scan of the working tree finds none.

### HI-03 Vulnerable React Router and follow-redirects
- **Severity:** High (npm audit)
- **Affected file:** `frontend/package-lock.json`
- **Root cause:** `react-router-dom@7.18.4` (route-manifest DoS, turbo-stream
  prototype pollution) and `follow-redirects@1.16.1` via axios (cross-realm
  header leak).
- **Impact:** denial of service / prototype pollution / credential header leak
  depending on usage.
- **Recommended fix:** update within the existing ranges.
- **Actual fix:** `react-router-dom@7.18.7`, `axios@1.22.0`
  (`follow-redirects@1.16.3`).
- **Verification:** `npm audit` → 0 vulnerabilities; frontend tests, lint and
  production build pass.

---

## Medium

### ME-01 Owner could read and spoof customer–driver chat
- **Severity:** Medium
- **Affected file:** `backend/realtime/socket.js`
- **Root cause:** the booking room was used for chat events, and
  `authorizeBooking` admits the car owner and admins to that room.
- **Impact:** an owner could join their booking room and receive private
  customer–driver messages, typing and read receipts, and mark messages read.
- **Recommended fix:** a separate chat room containing only the two chat
  participants.
- **Actual fix:** customers/drivers join `chat:<bookingId>`; messages, typing,
  read receipts and presence use that room. Owners/admins stay in the booking
  room for trip/location data only.
- **Verification:** code review. A websocket-level automated test was not added.

### ME-02 Regex injection / ReDoS in assignable-driver filter
- **Severity:** Medium
- **Affected file:** `backend/controllers/adminDriverController.js`
- **Root cause:** `String(req.query.serviceArea)` was used directly as `$regex`.
- **Impact:** pattern injection and catastrophic backtracking; an invalid
  pattern can throw a database error.
- **Recommended fix:** escape metacharacters and bound the length.
- **Actual fix:** escape `[.*+?^${}()|[\]\\]`, limit to 60 characters.
- **Verification:** code-verified; the authorization test exercises the endpoint
  successfully for an approved owner.

### ME-03 Connection-state recovery skipped JWT middleware
- **Severity:** Medium
- **Affected file:** `backend/realtime/socket.js`
- **Root cause:** Socket.IO `connectionStateRecovery` defaults to
  `skipMiddlewares: true`, so a recovered session restored rooms without
  re-checking the token, `tokenVersion` or `isBlocked`.
- **Impact:** a blocked or revoked user could keep receiving room events for up
  to 2 minutes after reconnect.
- **Recommended fix:** keep recovery but never skip authentication.
- **Actual fix:** `skipMiddlewares: false`.
- **Verification:** confirmed in `socket.io/dist/index.js` (default) and
  `namespace.js` (skip condition); the option is now overridden.

### ME-04 Blocked accounts kept live sockets and valid JWTs
- **Severity:** Medium
- **Affected file:** `backend/controllers/adminController.js`,
  `backend/realtime/socket.js`
- **Root cause:** blocking set `isBlocked` but did not bump `tokenVersion` or
  disconnect existing sockets; Socket.IO checked the flag only at handshake.
- **Impact:** a blocked user could continue chatting, sharing location and
  receiving events until token expiry.
- **Recommended fix:** revoke tokens and disconnect sockets on block.
- **Actual fix:** blocking increments `tokenVersion` and calls the new
  `disconnectUser()`.
- **Verification:** runtime test “blocked account is rejected” passes (HTTP).
  Socket disconnection was code-verified.

### ME-05 Driver identity documents stored as public Cloudinary assets
- **Severity:** Medium
- **Affected file:** `backend/controllers/driverController.js`,
  `backend/middleware/uploadMiddleware.js`, `backend/models/DriverProfile.js`
- **Root cause:** uploads used Cloudinary's default public delivery; API access
  was authorized, but anyone with the URL could open the document.
- **Impact:** licence/CNIC images could leak through history, logs or referrers.
- **Recommended fix:** authenticated delivery with signed, short-lived URLs.
- **Actual fix:** new uploads use `type/access_mode: authenticated`; API
  responses return 5-minute signed URLs (admin and the document owner). Legacy
  documents keep their old URL until re-uploaded (documented residual risk).
- **Verification:** code-verified; Cloudinary integration was not exercised with
  live credentials in this audit.

### ME-06 JWT stored in `localStorage`
- **Severity:** Medium
- **Affected file:** `frontend/src/context/AuthContext.jsx`,
  `frontend/src/services/api.js`
- **Root cause:** SPA stores the bearer token in `localStorage`.
- **Impact:** any XSS can steal the session; third-party scripts can read it.
- **Recommended fix:** HttpOnly, Secure, SameSite cookie + CSRF protection.
- **Actual fix:** not implemented. The existing cross-origin SPA + Socket.IO
  bearer flow would need a full auth migration, which risks breaking the app.
  The CSP (no `unsafe-inline` scripts), 1-day token expiry and server-side token
  version revocation reduce the impact. Documented as an accepted risk.
- **Verification:** `SECURITY.md` known limitations; no change to the flow.

### ME-07 OAuth session token in URL
- **Severity:** Medium
- **Affected file:** `backend/controllers/authController.js`,
  `frontend/src/pages/auth/OAuthCallback.jsx`
- **Root cause:** the OAuth callback redirected with `?token=`.
- **Impact:** token could appear in proxy/access logs, referrers and history.
- **Recommended fix:** one-time code exchange (strongest) or at minimum a URL
  fragment that is never sent to servers.
- **Actual fix:** token is delivered in the URL fragment and removed with
  `history.replaceState` after validation. Fragment exposure in the local
  browser history for the brief redirect window remains.
- **Verification:** code-verified; frontend build passes.

### ME-08 Raw card number/CVV handled by the app in sandbox mode
- **Severity:** Medium (High if ever enabled in production)
- **Affected file:** `frontend/src/components/payment/PaymentForm.jsx`,
  `backend/controllers/paymentController.js`
- **Root cause:** the simulated card processor posts PAN/CVC to the app backend.
  The backend stores only brand and last 4 (verified in code).
- **Impact:** dev/sandbox environment falls in PCI scope; the UI text overstates
  the tokenisation.
- **Recommended fix:** use Stripe Elements for all real flows.
- **Actual fix:** the guard already disables this path when
  `NODE_ENV=production` (`simulatedPaymentsEnabled`). It stays a development-only
  simulator; the Stripe path uses PaymentElement. Documented, not removed
  (would break the sandbox demo).
- **Verification:** code-verified guard; no card data is persisted.

### ME-09 Push subscription could be re-bound to another account
- **Severity:** Medium (Low impact, easy to trigger)
- **Affected file:** `backend/controllers/notificationController.js`
- **Root cause:** upsert filtered only by `endpoint` and overwrote `user`.
- **Impact:** anyone who learns another device's endpoint could re-bind or break
  its notifications.
- **Recommended fix:** reject cross-user re-binding and update only the owner.
- **Actual fix:** existing endpoint owned by another user → `409`; update filter
  includes `user`.
- **Verification:** runtime test “push subscription cannot be re-bound” passes.

---

## Low

### LO-01 `booking:leave` had no membership check
- **Affected file:** `backend/realtime/socket.js`
- **Root cause:** any authenticated socket could leave (and broadcast presence for) an arbitrary booking id.
- **Impact:** spoofed presence events and UI spam; no data disclosure.
- **Fix:** only act when the socket actually joined that booking; presence goes to the chat room.
- **Verification:** code-verified.

### LO-02 Previous driver stayed in the conversation list after reassignment
- **Affected file:** `backend/controllers/chatController.js`, `backend/controllers/driverController.js`
- **Root cause:** `participants` accumulated old drivers and the list queried `participants`.
- **Impact:** an old driver could see booking metadata and the last message preview.
- **Fix:** list by `customer`/`driver` only; reassignment replaces `participants`.
- **Verification:** runtime test “owner conversation list does not expose …” covers the list scoping; old-driver case is code-verified.

### LO-03 SOS could reference arbitrary bookings/trips
- **Affected file:** `backend/controllers/emergencyController.js`
- **Root cause:** ids were validated as ObjectIds but not for ownership.
- **Impact:** admin dashboard pollution / false alerts.
- **Fix:** the booking/trip must belong to the caller.
- **Verification:** runtime test “SOS cannot be attached to another user's booking” passes.

### LO-04 Pending/rejected owners could use owner APIs
- **Affected file:** `backend/routes/assignmentRoutes.js`, `backend/routes/bookingRoutes.js`
- **Root cause:** only car routes applied `requireApprovedOwner`.
- **Impact:** unapproved owners could read customer contact data and manage assignments.
- **Fix:** `requireApprovedOwner` / new `requireApprovedOwnerOrAdmin` applied.
- **Verification:** runtime test “pending owner cannot read owner bookings or assign drivers” passes.

### LO-05 Suspended driver can still finish an active trip
- **Affected file:** `backend/routes/driverRoutes.js`, `backend/routes/tripRoutes.js`
- **Root cause:** no approval middleware on trip status/location routes.
- **Impact:** policy-level; ownership filters prevent touching other drivers' trips.
- **Fix:** accepted for safety: a suspended driver must be able to complete or cancel an in-progress trip. New assignments are already blocked by `requireApprovedDriver`.
- **Verification:** documented in `SECURITY.md`; not changed.

### LO-06 Owners could enumerate drivers' phone and live location
- **Affected file:** `backend/controllers/adminDriverController.js`
- **Root cause:** the assignable-drivers endpoint returned all fields to owners and admins.
- **Impact:** unnecessary personal-data exposure to owners.
- **Fix:** phone/currentLocation are admin-only.
- **Verification:** runtime test “owner sees assignable drivers without private phone/location” passes.

### LO-07 `href` built from API data without scheme validation
- **Affected file:** `frontend/src/pages/admin/AdminDrivers.jsx`
- **Root cause:** `<a href={document.url}>`.
- **Impact:** a `javascript:`/`data:` value could be navigated to (limited by browsers).
- **Fix:** new `safeExternalUrl()` allows only http(s); otherwise “Unavailable”.
- **Verification:** lint/build pass.

### LO-08 Service-worker notification target not validated
- **Affected file:** `frontend/public/sw.js`
- **Root cause:** `clients.navigate(data.url)` trusted the payload.
- **Impact:** open redirect if a future push payload becomes user-controlled.
- **Fix:** resolve against the origin and reject off-origin targets.
- **Verification:** code-verified.

### LO-09 Axios interceptor overwrote an explicit Authorization header
- **Affected file:** `frontend/src/services/api.js`
- **Root cause:** the stored token always replaced the header.
- **Impact:** OAuth token validation could use a stale session.
- **Fix:** only set the header when absent.
- **Verification:** lint/build pass.

### LO-10 CSV formula injection in admin exports
- **Affected file:** `frontend/src/pages/admin/Bookings.jsx`, `frontend/src/pages/admin/Reports.jsx`
- **Root cause:** only quotes were doubled.
- **Impact:** a customer-controlled name starting with `=`, `+`, `-`, `@` could execute in a spreadsheet.
- **Fix:** shared `csvCell()` prefixes such values with `'`.
- **Verification:** lint/build pass.

### LO-11 Chat `before` cursor was an arbitrary-message oracle
- **Affected file:** `backend/controllers/chatController.js`
- **Root cause:** `ChatMessage.findById(before)` without checking the conversation.
- **Impact:** existence/timestamp oracle for guessed message ids.
- **Fix:** query includes `conversation: access.conversation._id`.
- **Verification:** code-verified.

### LO-12 Cash payment confirms a pending booking
- **Affected file:** `backend/controllers/paymentController.js`
- **Root cause:** `if (booking.status === "pending") booking.status = "confirmed"` on a client-chosen `method: "cash"`.
- **Impact:** bypasses owner confirmation.
- **Fix:** not changed; this is an existing business rule and needs a product decision. Documented for the owner.

### LO-13 No refresh-token rotation
- **Affected file:** auth flow
- **Status:** accepted. A 1-day JWT plus server-side `tokenVersion` revocation covers logout/password-change; a refresh-token design would be a larger change.

### LO-14 In-memory rate limits
- **Affected file:** `backend/middleware/rateLimitMiddleware.js`
- **Status:** accepted. Per-instance budgets; use Redis-backed stores when running multiple instances.

### LO-15 ReDoS in other search endpoints
- **Status:** accepted/residual. `$regex` inputs are escaped in the reviewed admin endpoints, but not every controller was proven to escape them. See `SECURITY.md`.

### LO-16 Legacy public driver documents
- **Status:** accepted residual. Documents uploaded before ME-05 keep their public URL until they are re-uploaded/deleted.

---

## Controls verified as already correct

- **Routes:** every `/api/admin/*` route is behind `protect` + `authorize("admin")`;
  role comes from the database (`authMiddleware`), never from the request body or headers.
- **Payments:** Stripe webhook signature is verified with the raw body; booking
  metadata, user id, currency and amount are re-checked server-side; payment
  idempotency and booking ownership checks exist; the admin refund route is
  admin-only.
- **Uploads:** size/count limits, MIME allowlist, magic-byte validation
  (unit-tested), randomized Cloudinary ids.
- **OTP:** HMAC-hashed codes, constant-time comparison, single use, attempt and
  resend limits, expiry.
- **OAuth:** random state in an HttpOnly SameSite cookie, compared on callback.
- **Frontend:** no `dangerouslySetInnerHTML`, `innerHTML`, `eval` or
  `new Function`; no `postMessage` handlers; no secrets in the built bundle;
  service worker never caches `/api` responses.
- **Repository:** `.env` files are gitignored and were never tracked; no private
  key or certificate was ever tracked (history scan).
- **Headers/CORS/rate limit:** verified live (see the implementation report).

## Not verified in this audit

- Live production response headers and Vercel/GitHub/MongoDB settings (no access
  to the deployment or the accounts; the configuration guide lists what to set).
- Stripe live payments (test keys only; no destructive tests).
- Browser-level execution of the XSS payload and websocket chat isolation
  (code-reviewed, not exploited).
- A full third-party penetration test or automated DAST scan against the live
  site was not performed; destructive/load tests against production are
  explicitly out of scope.
