# DriveEasy Centralized Hosting Guide

Run the complete DriveEasy platform on one laptop. Friends open a URL in their browser; nothing is installed on their devices.

```
                    ┌──────────────────────────── Host laptop ────────────────────────────┐
  friends' browser  │                                                                       │
  ── HTTPS ────────▶│  Cloudflare edge ──tunnel──▶ Express :5000 ──▶ MongoDB :27017 (local)  │
  (phone / laptop)  │                              │  serves frontend/dist                    │
                    │                              └─ Socket.IO (chat, GPS, notifications)   │
                    └───────────────────────────────────────────────────────────────────────┘
```

Only the tunnel (or port 5000 on a private Wi-Fi) is reachable. MongoDB is never exposed.

---

## 1. Run the server on your laptop

Prerequisites on the **host laptop only**: Node.js 20+, MongoDB running, npm.

```powershell
cd "C:\Users\atifs\Documents\3rd Semester\SE Project\car-rental-platform"

# First time only
cd backend
npm install
copy .env.example .env
# edit backend/.env: JWT_SECRET, OTP_SECRET, MONGODB_URI, SMTP, Stripe/Cloudinary if used
npm run create:admin
cd ..

cd frontend
npm install
cd ..
```

Start everything:

```powershell
.\start-server.bat              # build if needed, start backend
.\start-server.bat --tunnel     # also start the Cloudflare tunnel
```

or use PowerShell directly:

```powershell
node backend\scripts\server-manager.mjs start --tunnel
```

Stop / restart / check:

```powershell
.\stop-server.bat
node backend\scripts\server-manager.mjs restart --tunnel
.\check-server.bat
```

Linux/macOS: `./start-server.sh`, `./stop-server.sh`, `./check-server.sh`.

The manager keeps PID files in `.run/` and refuses to start a second copy. `stop-server.bat` only stops processes it started.

Keep the laptop awake while hosting:

```powershell
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
```

## 2. Configure MongoDB

MongoDB runs on the host laptop and is used only by the backend.

```powershell
Get-Service MongoDB
# backend/.env
MONGODB_URI=mongodb://127.0.0.1:27017/car_rental_platform
```

- Keep MongoDB bound to `127.0.0.1`. Never open port 27017 in the firewall or router.
- Remote users reach data only through authenticated DriveEasy APIs with role checks.
- The backend reconnects automatically; `/api/health` returns `503 DEGRADED` while the database is down.
- Backups: `cd backend; npm run backup` (JSONL export to `backups/<timestamp>/`, git-ignored). Restore a collection with:
  `mongoimport --uri "<MONGODB_URI>" --collection bookings --file bookings.jsonl`
- Schedule backups with Task Scheduler, for example:
  `schtasks /create /tn "DriveEasy backup" /tr "cmd /c cd /d C:\path\car-rental-platform\backend && npm run backup" /sc daily /st 02:00`

## 3. Build the frontend

```powershell
.\build-production.bat
# or
cd frontend; npm run build
```

Vite writes `frontend/dist`. The Express backend serves it (React Router fallback included), so there is no separate frontend server and the Vite dev server is never public.

Check:

```powershell
curl http://localhost:5000/                 # HTML shell
curl http://localhost:5000/cars             # deep link after refresh
curl http://localhost:5000/api/health       # {"status":"OK",...}
```

## 4. Start the backend

```powershell
.\start-server.bat
```

The backend listens on `0.0.0.0:5000` by default (`HOST`/`PORT` in `backend/.env`), serves `/api/*`, `/socket.io` and the frontend. Logs are in `.run/server.out.log` and `.run/server.err.log`; errors are redacted before they are stored or displayed.

Graceful shutdown: the stop script requests a clean shutdown, waits for connections and the database to close, and force-terminates only after 12 seconds.

## 5. Configure Cloudflare Tunnel

Install `cloudflared` **once on the host laptop**:

```powershell
winget install Cloudflare.cloudflared
# reopen the terminal afterwards, then:
cloudflared --version
```

### No domain?

A **named** Cloudflare tunnel needs a hostname on a domain in your Cloudflare account; there is no way to publish one without a domain. Two temporary alternatives work without one:

```powershell
.\start-tunnel.bat --quick   # random https://<words>.trycloudflare.com URL
.\start-tunnel.bat --ssh     # serveo.net SSH tunnel, no account needed
```

- `--quick` asks Cloudflare for a temporary quick tunnel. If `api.trycloudflare.com` is unreachable, retry later.
- `--ssh` uses the built-in OpenSSH client and `serveo.net`; it prints a temporary `https://…serveousercontent.com` URL. It is **experimental**: a browser warning page appears first, and the free tunnel showed HTTP/2 errors under the SPA's parallel asset loads. Use Cloudflare Tunnel with a domain for anything real.

Both write the URL to `.run/public-url.txt`, which the server dashboard and CORS policy read.

Stop only the tunnel (keeps the backend running):

```powershell
.\stop-tunnel.bat
```

### Quick tunnel details

```powershell
.\start-tunnel.bat
```

The manager starts `cloudflared tunnel --url http://localhost:5000`, detects the `https://<random>.trycloudflare.com` URL, writes it to `.run/public-url.txt` and prints it. The URL changes each time the tunnel restarts.

### Persistent named tunnel with your own domain

```powershell
cloudflared tunnel login
cloudflared tunnel create driveeasy
cloudflared tunnel route dns driveeasy driveeasy.example.com
```

Then in `backend/.env`:

```
CLOUDFLARE_TUNNEL_NAME=driveeasy
PUBLIC_URL=https://driveeasy.example.com
TRUST_PROXY=1
```

and run `.\start-tunnel.bat`. A `cloudflared/config.example.yml` with ingress rules is included; you can also run it directly:

```powershell
cloudflared tunnel --config cloudflared\config.yml run driveeasy
```

Or use a dashboard token instead of a local tunnel:

```
CLOUDFLARE_TUNNEL_TOKEN=<token from the Cloudflare dashboard>
PUBLIC_URL=https://driveeasy.example.com
TRUST_PROXY=1
```

The token is passed to `cloudflared` through its environment, never on the command line.

Stop the tunnel with `.\stop-server.bat` (stops the tunnel too) or kill the PID in `.run/tunnel.pid`.

## 6. Obtain and share the public URL

```powershell
.\check-server.bat
```

Shows:

```
Backend:  running (PID …)
Tunnel:   running (PID …)
Public:   https://driveeasy.example.com
Local:    http://localhost:5000
Wi-Fi:    http://192.168.1.20:5000  (same network only)
Health:   200 {"status":"OK",...}
MongoDB:  reachable
```

Send the **Public** URL to friends. They open it in Chrome/Safari; no installation.

## 7. Stop the server

```powershell
.\stop-server.bat
```

Stops the manager-started backend gracefully and the tunnel. Processes started by hand are untouched.

## 8. Restart the server

```powershell
node backend\scripts\server-manager.mjs restart --tunnel
```

Rebuild after frontend changes:

```powershell
.\build-production.bat
.\stop-server.bat
.\start-server.bat --tunnel
```

## 9. Same-Wi-Fi access (LAN)

```powershell
.\check-server.bat            # shows the Wi-Fi URL
curl http://192.168.1.20:5000/api/health
```

Allow port 5000 on private networks only (run PowerShell as Administrator):

```powershell
New-NetFirewallRule -DisplayName "DriveEasy backend" -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow -Profile Private
```

Remove it with:

```powershell
Remove-NetFirewallRule -DisplayName "DriveEasy backend"
```

Do not create a rule for MongoDB (27017).

## 10. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `port 5000 is already in use` | Another process (or a second copy) is running: `Get-NetTCPConnection -LocalPort 5000`. Stop it or change `PORT`. |
| `MongoDB is not reachable` | `Get-Service MongoDB`; check `MONGODB_URI` in `backend/.env`. |
| Public URL shows Cloudflare 502 | Tunnel is up but the backend is down: `.\start-server.bat`, then `.\check-server.bat`. |
| Public URL shows Cloudflare 1033 | Tunnel process is down: `.\start-tunnel.bat`. |
| Login page loads but API calls fail | Open the site through the URL printed by the server (not a mix of `localhost` and `127.0.0.1`); the frontend derives the API origin from the page. |
| Real-time doesn't connect | Quick tunnels support WebSockets automatically; check the browser console and `TRUST_PROXY=1` for named tunnels. |
| Refresh on `/cars/123` gives 404 | `frontend/dist` is missing or an old build: `.\build-production.bat`. |
| OTP email not delivered | `cd backend; npm run test:email` and fix SMTP settings. |
| Images don't load | Cloudinary credentials missing or network blocked; check `backend/.env`. |
| `cloudflared is not installed` | `winget install Cloudflare.cloudflared`, reopen the terminal. |
| Friends get a certificate error | The tunnel gives a valid HTTPS certificate. A self-signed LAN certificate is only for `https://<ip>:5000` and must be trusted manually. |

Server logs: `.run/server.err.log`, `.run/server.out.log`, `.run/tunnel.err.log`.
Protected diagnostics: open `/admin/server` as an administrator.

## 11. HTTPS

- **Public access:** Cloudflare Tunnel terminates TLS at the edge; the URL is HTTPS and WebSocket upgrades become `wss://` automatically. Nothing to configure on the laptop.
- **LAN access:** HTTP works. For GPS, camera and push on phones a secure context is required, so generate the local certificate:
  `cd backend; npm run cert:lan` then set `SSL_KEY`/`SSL_CERT` in `backend/.env` and trust `backend/certs/lan-cert.pem` on each phone once. See `LAN_SETUP.md`.

## 12. OAuth and payment callbacks

Set these in `backend/.env` when the app is public:

```
PUBLIC_URL=https://driveeasy.example.com
SERVER_URL=https://driveeasy.example.com
CLIENT_URL=https://driveeasy.example.com
ALLOWED_ORIGINS=https://driveeasy.example.com
TRUST_PROXY=1
```

- **Google OAuth** authorized redirect URI: `https://driveeasy.example.com/api/auth/google/callback`
- **GitHub OAuth** callback URL: `https://driveeasy.example.com/api/auth/github/callback`
- **Stripe webhook** endpoint: `https://driveeasy.example.com/api/payments/webhook` (event `payment_intent.succeeded`; copy the signing secret into `STRIPE_WEBHOOK_SECRET`).
- Local Stripe testing without a public URL:
  `stripe listen --forward-to localhost:5000/api/payments/webhook`
- **Stripe publishable key** is a frontend build-time variable in `frontend/.env` (`VITE_STRIPE_PUBLISHABLE_KEY`). Never put secret keys there.
- **Web push** needs HTTPS (the tunnel provides it) and valid VAPID keys.

Restart the backend after changing `.env`.

---

## Verification checklist

| Test | How | Status in this repository |
|---|---|---|
| Host opens the app | `http://localhost:5000` | Verified |
| Another device on Wi-Fi | `http://<lan-ip>:5000` | Interface binding verified from the host; needs a second device for the final check |
| Public URL (laptop / Android / iPhone) | Share the tunnel URL | Requires `cloudflared` + a tunnel; not verifiable here |
| Login / registration remotely | Use the public URL | Code verified by tests; needs OTP mailbox + tunnel |
| Booking / payment | Sandbox checkout; Stripe test keys | Sandbox endpoints implemented; Stripe needs test credentials |
| Owner / driver / admin dashboards | Log in with each role | Verified by browser smoke tests |
| Images load remotely | Cloudinary-backed listing | Needs Cloudinary credentials |
| Chat / live tracking / Socket.IO | Two sessions, then toggle Wi-Fi | Socket suite verified; reconnection logic implemented |
| Page refresh on deep links | Refresh `/cars` | Verified (SPA fallback) |
| Shared database between devices | Book on one device, view on another | Single MongoDB instance; verified by API tests |

Features that need external credentials or a real second device are always marked as such; nothing is claimed as verified without being run.
