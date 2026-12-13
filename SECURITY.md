# Security

DriveEasy is a MERN car-rental platform. This document describes the controls
that are implemented in the repository and what still has to be configured in
the deployment environment.

## Reporting a vulnerability

Please do not open a public issue for security problems. Contact the maintainer
privately with the affected endpoint, reproduction steps and impact.

## Implemented controls

### HTTP and browser hardening

- Helmet security headers, including a strict Content-Security-Policy that only
  allows the origins the app actually uses (Stripe, Google Fonts, OpenStreetMap,
  Cloudinary), `X-Content-Type-Options`, `Referrer-Policy`, frameguard and
  `Permissions-Policy`.
- HSTS is emitted only over HTTPS. `FORCE_HTTPS=true` redirects plain HTTP when
  the API is public.
- Vercel serves the frontend with the same header set (`frontend/vercel.json`).
- `x-powered-by` is disabled; API responses are `Cache-Control: no-store`.
- CORS is an explicit allowlist. Private-LAN origins are allowed by default only
  in development; in production `ALLOW_LAN_ORIGINS` must be set to `true`
  explicitly.
- Request timeouts (`headersTimeout`, `requestTimeout`, `keepAliveTimeout`) and
  a 1 MB JSON body limit.

### Input and data protection

- NoSQL-injection sanitizer for body, query and params: MongoDB operators
  (`$gt`, `$ne`, ...), dotted keys and `__proto__`/`constructor`/`prototype` are
  removed. HTTP parameter pollution is collapsed.
- Mongoose schema validation for every model; Stripe webhooks keep their raw
  body so the signature check is not weakened.
- Uploads accept only JPEG/PNG/WebP/GIF, are size/count limited, and the real
  file signature (magic bytes) is verified before storage. SVG is rejected.
- Internal 500 error details are hidden in production.

### Authentication and sessions

- Passwords are hashed with bcrypt (cost 12).
- Password policy: minimum 8 characters, maximum 72 bytes (bcrypt limit), common
  passwords/sequences and the user's name or email are rejected.
- Two-step login with email OTP; OTP codes are HMAC-hashed with
  `OTP_SECRET`, compared in constant time, single-use, attempt-limited and
  expiring.
- JWTs use HS256, a fixed issuer/audience and a `tv` (token version) claim.
  Password change/reset, logout and account block increment `tokenVersion`,
  revoking every older token on REST and Socket.IO.
- Brute-force protection: per-IP rate limits, per-account lock after
  `LOGIN_MAX_ATTEMPTS` failures, and a dummy bcrypt comparison for unknown
  emails to avoid user enumeration by timing.
- OAuth state is a random value stored in an HttpOnly cookie and compared on
  callback.

### Realtime and payments

- Socket.IO connections require a valid JWT; every booking room join is
  authorized per user and role, and events have their own rate limits.
- Stripe webhooks are verified with `stripe.webhooks.constructEvent` and the
  raw request body.

### Dependencies

`npm audit` is clean for both the backend and frontend production dependencies
at the time of writing. Run it again after dependency changes.

## Production checklist

Set these in the hosting provider (not just in a local `.env`):

| Variable | Requirement |
|---|---|
| `NODE_ENV` | `production` |
| `JWT_SECRET` | 32+ random characters, never the `.env.example` value |
| `OTP_SECRET` | 32+ random characters (or a strong `JWT_SECRET` fallback) |
| `MONGODB_URI` | Atlas/private database with authentication and network allowlist |
| `CLIENT_URL` / `ALLOWED_ORIGINS` | Exact frontend origin(s), e.g. `https://your-app.vercel.app` |
| `ALLOW_LAN_ORIGINS` | `false` for a public deployment |
| `TRUST_PROXY` | `1` behind Vercel/Cloudflare/nginx, `0` when directly exposed |
| `FORCE_HTTPS` | `true` for a public HTTPS deployment |
| `STRIPE_WEBHOOK_SECRET` | Real webhook signing secret |

The backend refuses to start in production with a missing, placeholder or short
`JWT_SECRET`. It only warns about weaker optional settings.

Changing `JWT_ISSUER`/`JWT_AUDIENCE` or `JWT_SECRET` signs out every user once.

### Actions outside this repository

- Rotate the Cloudflare Tunnel token that was previously committed in
  `backend/.env.example`; it remains in git history even though the current file
  uses a placeholder. Also rotate any other credential that was ever committed.
- Enable MongoDB authentication, a restricted network allowlist and backups.
- Keep Vercel and the backend host on HTTPS only.
- Add a WAF/edge rate limit (Cloudflare/Vercel) if the deployment is public.

## Known limitations

- JWTs are stored in `localStorage` on the frontend (existing architecture).
  The CSP limits XSS, but an HttpOnly cookie design would be stronger if the
  auth flow is ever refactored.
- The OAuth callback passes the JWT in the redirect query string (existing
  flow). It is short-lived but can appear in browser history; a one-time code
  exchange would be stronger.
- Search endpoints that build regular expressions from user input are not
  uniformly ReDoS-guarded. Prefer escaped/literal matching when touching them.
- Rate limits use in-memory stores. With multiple backend instances each
  instance has its own budget; use a shared Redis-backed store at that scale.
- Upload validation checks type and signature, not malware content. Cloudinary
  is the storage boundary.
- This is application-level hardening, not a penetration test or a guarantee
  against every attack.

## Verification

```bash
cd backend
npm test            # includes the security middleware/policy tests
npm audit --omit=dev --registry=https://registry.npmjs.org

cd ../frontend
npm run lint
npm run build
npm audit --omit=dev --registry=https://registry.npmjs.org
```
