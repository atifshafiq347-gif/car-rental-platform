# Security Configuration Guide

This guide covers the settings that live **outside the repository**: Vercel,
the backend host, MongoDB, GitHub, Stripe and Cloudinary. Code-level controls
are described in [SECURITY.md](../../SECURITY.md) and the audit reports.

> Never paste real secret values into this file, a ticket, a screenshot or a
> commit. Store them in the deployment platform's encrypted environment store.

## 1. Environment variables

### Frontend (Vercel)

Only variables prefixed with `VITE_` are embedded in the public JavaScript
bundle. Treat every `VITE_` value as public.

| Variable | Value | Secret? |
|---|---|---|
| `VITE_API_URL` | `https://<backend-host>/api` | No |
| `VITE_SOCKET_URL` | `https://<backend-host>` (optional) | No |
| `VITE_ROUTING_URL` | OSRM-compatible URL | No |
| `VITE_STRIPE_PUBLISHABLE_KEY` | `pk_live_...` / `pk_test_...` | No (publishable by design) |
| `VITE_PAYMENT_PROVIDER` | `stripe` or `sandbox` | No |
| `VITE_PAYMENT_CURRENCY` | e.g. `USD` | No |
| `VITE_ENABLE_MOCK_PAYMENTS` | `false` in production | No |

Never add `STRIPE_SECRET_KEY`, `JWT_SECRET`, `MONGODB_URI`, Cloudinary secrets,
SMTP passwords or OAuth client secrets to Vercel's frontend environment.

### Backend (backend host)

Required in production (see `backend/.env.example` for the full list):

| Variable | Requirement |
|---|---|
| `NODE_ENV` | `production` |
| `PORT`, `HOST` | Provided by the host; `HOST=0.0.0.0` only behind a proxy/firewall |
| `MONGODB_URI` | Atlas/private URI with auth and TLS |
| `JWT_SECRET` | 32+ random characters, unique per environment |
| `OTP_SECRET` | 32+ random characters |
| `JWT_EXPIRES_IN` | `1d` or shorter |
| `CLIENT_URL` | Exact Vercel origin, e.g. `https://driveeasy.vercel.app` |
| `ALLOWED_ORIGINS` | Extra exact origins, comma-separated (optional) |
| `ALLOW_LAN_ORIGINS` | `false` for public deployments |
| `TRUST_PROXY` | `1` behind Vercel/nginx/Cloudflare, `0` if directly exposed |
| `FORCE_HTTPS` | `true` for public HTTPS deployments |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Live/test pair, never in the frontend |
| `SMTP_USER`, `SMTP_PASS` | Gmail address + App Password |
| `CLOUDINARY_*` | Backend only |
| `VAPID_*` | Backend only (public key is served intentionally) |

Generate secrets:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Rotating `JWT_SECRET` (or changing `JWT_ISSUER`/`JWT_AUDIENCE`) signs out every
user once. Rotating `OTP_SECRET` invalidates pending OTP codes.

## 2. Vercel

1. Project root directory: `frontend` (Vite). Build command `npm run build`,
   output `dist`.
2. `frontend/vercel.json` provides CSP, HSTS, frame protection, permissions
   policy and referrer policy for every response. Deploy after changing it and
   verify the headers on the live URL.
3. Production environment variables only hold `VITE_*` public values (above).
4. Use separate Vercel projects (or environments) for preview and production
   with different backend URLs and Stripe test/live keys.
5. Enable Vercel Authentication / Deployment Protection for preview
   deployments if the project is public-facing.
6. Keep the frontend on HTTPS only.
7. Do not expose backend diagnostics: the backend `/api/health` is public by
   design but returns only status, uptime and database state.

Important: Vercel only hosts the React frontend here. It does **not** protect
the Express API or MongoDB.

## 3. Backend hosting

1. Run the backend as a long-lived Node process (Render/Railway/Fly/VPS). A
   serverless function is not suitable for Socket.IO.
2. Set `NODE_ENV=production`, `TRUST_PROXY=1` behind the platform proxy and
   `FORCE_HTTPS=true`.
3. Expose only HTTPS (443) publicly. Do not expose MongoDB or the Node port
   directly.
4. Set a strong `JWT_SECRET`/`OTP_SECRET` in the host's secret manager. The API
   refuses to boot in production with a placeholder or short JWT secret.
5. Configure `CLIENT_URL` with the exact Vercel origin and keep
   `ALLOW_LAN_ORIGINS=false`.
6. Register the Stripe webhook at `https://<backend>/api/payments/webhook`
   and set `STRIPE_WEBHOOK_SECRET`.
7. Keep logs private; the app never logs passwords, JWTs, OTPs or card data,
   but platform logs still need access control.

## 4. MongoDB

1. Use MongoDB Atlas (or a properly administered self-hosted cluster) with
   authentication enabled.
2. Create a least-privilege application user for one database
   (`readWrite` on `car_rental_platform`), not an admin user.
3. Network access: allow only the backend host's static egress IPs (and your
   own IP for maintenance). Never `0.0.0.0/0` and never expose port 27017
   publicly.
4. Use a `mongodb+srv://` connection string so the driver uses TLS. Keep the
   URI in the backend secret store only.
5. Enable continuous backups and test a restore.
6. The app sanitises `$`/dotted keys and relies on Mongoose schema validation,
   but the database user must still be least-privileged.

## 5. GitHub

Repository settings (Settings → Code security):

- Enable **Secret scanning** and **Push protection** (public repos; private
  repos need GitHub Advanced Security).
- Enable **Dependabot alerts** and **Dependabot security updates**
  (`.github/dependabot.yml` adds weekly version updates).
- Enable **CodeQL** default setup where available, or use
  `.github/workflows/security.yml` (CodeQL runs on public repositories).
- Enable **Dependency graph**.

Branch protection for `main`/`master`:

- Require pull requests and at least one review.
- Require the `Security checks` workflow (and existing CI) to pass.
- Require linear history / no force-push.
- Restrict who can push to the production branch.

Actions permissions (Settings → Actions → General):

- Limit `GITHUB_TOKEN` to read-only contents by default.
- Do not allow untrusted workflows from forks to access secrets.
- Store deployment credentials as environment secrets, not repository files.

## 6. Stripe

1. Use test keys for development and live keys only in production.
2. Register the webhook endpoint; verify `STRIPE_WEBHOOK_SECRET`.
3. Keep the secret key on the backend only; the publishable key is the only
   Stripe value allowed in the frontend.
4. Enable Stripe Radar / 3D Secure as appropriate.
5. The app never stores card numbers or CVVs.

## 7. Cloudinary

1. Keep `CLOUDINARY_API_SECRET` on the backend only.
2. Driver documents contain personal data. Use authenticated/private delivery
   or signed URLs for them, and never put them in a public folder. (Check the
   current driver-document implementation before production use.)
3. Restrict allowed upload formats and size at the Cloudinary account level.

## 8. Credential rotation checklist

Rotate immediately if a value may have leaked (it is not enough to delete it
from the latest commit):

- [ ] `JWT_SECRET` and `OTP_SECRET`
- [ ] MongoDB database user password
- [ ] Stripe secret key and webhook secret
- [ ] Cloudinary API key/secret
- [ ] Google/GitHub OAuth client secrets
- [ ] Gmail App Password
- [ ] Cloudflare Tunnel token (the old one is in this repository's git history)
- [ ] VAPID keys if the private key was exposed

After rotating, update the backend host, redeploy and confirm old credentials
no longer work.

## 9. Verification

```bash
# Headers on the live frontend
curl -sI https://<vercel-url> | grep -iE 'content-security-policy|strict-transport|x-content-type|referrer|permissions|x-frame'

# Headers on the backend
curl -sI https://<backend>/api/health

# CORS: a foreign origin must not receive Access-Control-Allow-Origin
curl -sI -H "Origin: https://evil.example" https://<backend>/api/health

# Disallowed origin with a real request
curl -s -o /dev/null -w "%{http_code}\n" -H "Origin: https://evil.example" https://<backend>/api/health
```

Expected: security headers present; the foreign origin receives **no**
`Access-Control-Allow-Origin`; HTTPS only.
