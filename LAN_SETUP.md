# LAN Setup

Run the whole platform once on the main computer and open it from every phone, tablet and laptop on the same Wi‑Fi/LAN.

**One host only.** The main computer runs MongoDB, the backend and (in single-origin mode) the frontend. Other devices are clients: they never run their own backend or database.

```
                        Wi-Fi / LAN router
                               │
        ┌──────────────┬───────┴────────┬──────────────┐
   Main laptop      Android         iPhone          Tablet
 192.168.1.10     192.168.1.21    192.168.1.22    192.168.1.30
 ┌───────────────┐
 │ MongoDB       │        every device opens
 │ backend :5000 │  ◄──── http(s)://192.168.1.10:5000
 │ frontend/dist │
 └───────────────┘
```

---

## 1. Find the host computer's IPv4 address

Windows (PowerShell):

```powershell
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike "127.*" -and $_.PrefixOrigin -ne "WellKnown" } | Select-Object IPAddress, InterfaceAlias
```

or simply `ipconfig` and look for **IPv4 Address** on your Wi‑Fi adapter.

macOS: `ipconfig getifaddr en0` · Linux: `hostname -I | awk '{print $1}'`

Keep this IP. It appears in the backend startup log automatically:

```
LAN access: http://192.168.1.10:5000  (open this on other devices)
```

### Keep the IP stable

Reserve the address for the host in your router (DHCP reservation) or configure a static IP. If the IP changes, devices must open the new address.

---

## 2. Start the stack on the host

```powershell
# 1) MongoDB (service, or: mongod --dbpath C:\data\db)

# 2) Backend
cd backend
npm install
npm run dev          # listens on 0.0.0.0:5000

# 3A) Development frontend (hot reload) in a second terminal
cd frontend
npm install
npm run dev          # listens on 0.0.0.0:5173

# 3B) OR production-like single-origin mode (recommended for LAN use)
cd frontend
npm run build        # writes frontend/dist
# restart the backend: it automatically serves frontend/dist on :5000
```

- **Dev mode:** devices open `http://<HOST_IP>:5173`. The frontend talks to `<HOST_IP>:5000` automatically.
- **Single-origin mode:** devices open `http://<HOST_IP>:5000`. Frontend, API and Socket.IO share one origin and one port.

`backend/.env`:

```ini
HOST=0.0.0.0
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/car_rental_platform
CLIENT_URL=http://localhost:5173
ALLOW_LAN_ORIGINS=true
```

`frontend/.env` (dev mode):

```ini
VITE_API_URL=http://localhost:5000/api
```

The app rewrites `localhost` to the page's hostname, so a phone opening `http://192.168.1.10:5173` calls `http://192.168.1.10:5000/api` — no per-device configuration. In single-origin mode `VITE_API_URL` can be left empty.

---

## 3. Windows Firewall

Allow inbound connections on the **Private** network profile (admin PowerShell):

```powershell
New-NetFirewallRule -DisplayName "DriveEasy Backend 5000" -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "DriveEasy Vite 5173" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow -Profile Private
```

Make sure Windows classifies the Wi‑Fi network as **Private**, not Public. Do not open these ports on the public internet.

---

## 4. GPS on LAN devices requires HTTPS

Browsers only allow the Geolocation API (and camera/push) in a **secure context**: `https://` or `localhost`. Plain `http://192.168.x.x` cannot read GPS. Location-dependent screens detect this and offer manual address entry, but to use GPS, camera QR scanning and push on phones, use HTTPS.

### 4.1 Quick option: generated LAN certificate

```powershell
cd backend
npm run cert:lan
```

This creates `backend/certs/lan-key.pem` and `backend/certs/lan-cert.pem` containing `localhost`, `127.0.0.1`, `::1` and every current LAN IPv4 address. Add to `backend/.env`:

```ini
SSL_KEY=certs/lan-key.pem
SSL_CERT=certs/lan-cert.pem
```

Restart the backend and open `https://<HOST_IP>:5000` on each device. Because the certificate is self-signed, browsers warn until you install `backend/certs/lan-cert.pem` as a trusted certificate on that device (Android: Settings → Security → Install a certificate → CA; iOS: install profile + enable in Certificate Trust Settings; Windows: Trusted Root Certification Authorities). Re-run `npm run cert:lan` if the host IP changes.

### 4.2 Smoother option: mkcert (no browser warnings)

On the host (install once: `choco install mkcert` or `winget install mkcert`):

```powershell
mkcert -install
New-Item -ItemType Directory -Force backend\certs
mkcert -key-file backend\certs\lan-key.pem -cert-file backend\certs\lan-cert.pem 192.168.1.10 localhost 127.0.0.1
```

Add to `backend/.env`:

```ini
SSL_KEY=certs/lan-key.pem
SSL_CERT=certs/lan-cert.pem
```

Restart the backend. It now logs `HTTPS enabled` and devices open `https://192.168.1.10:5000`. In dev mode, Vite can also serve HTTPS by pointing it at the same files (see the Vite HTTPS docs) or you can use single-origin mode.

### 4.2 Trust the mkcert root certificate on each device

Find it with `mkcert -CAROOT` on the host (file: `rootCA.pem`).

- **Windows:** double-click `rootCA.pem` → Install Certificate → Local Machine → *Trusted Root Certification Authorities*.
- **Android:** copy the file, then Settings → Security → Encryption & credentials → Install a certificate → CA certificate. (Menu names differ by manufacturer.)
- **iPhone/iPad:** send the file (AirDrop/email), open the profile → Settings → General → VPN & Device Management → install, then Settings → General → About → Certificate Trust Settings → enable full trust.
- **macOS:** double-click → Keychain Access → System → set *Always Trust*.

Then open `https://<HOST_IP>:5000` once on each device. Without a trusted certificate, browsers will block GPS or show warnings.

> Alternative: keep GPS testing on the host itself (`http://localhost:5173` is a secure context), and use manual location entry on other devices until HTTPS is set up.

---

## 5. Verify with 10 devices

On each device open the same URL and sign in with a different account:

| Device | Suggested account | Check |
|---|---|---|
| Laptop 1 | Admin | Admin panel, live trips map |
| Laptop 2 | Owner | Owner studio, assign a driver |
| Android 1 | Customer | Book a with-driver car |
| Android 2 | Driver (approved, online) | Accept assignment |
| Android 3 | Customer 2 | Chat + live tracking |
| iPhone 1 | Driver 2 | Availability toggle |
| iPhone 2 | Customer 3 | PWA install prompt |
| Tablet 1 | Owner 2 | Car listing |
| Tablet 2 | Customer 4 | Booking flow |
| Extra laptop | Admin | Dashboard counters update |

Real-time checks:

1. Customer books with driver → owner/admin assigns driver → driver receives the offer instantly.
2. Driver accepts → customer sees driver details.
3. Driver shares location → customer map moves; other customers cannot see it.
4. Chat both ways: delivered/read ticks, typing indicator.
5. Driver completes trip → customer sees completion, earnings update.

---

## 6. Capacity notes

- 10–30 light browser clients on one machine is a practical target with local MongoDB. This is not a claim of unlimited scalability.
- Socket.IO on one Node process handles the test load fine. Set `REDIS_URL` to enable the Redis adapter when running multiple backend processes (sticky sessions required at the load balancer), and tune `MONGO_MAX_POOL_SIZE` for the Mongo connection pool.
- Keep the host laptop awake and connected to power.

---

## 7. Troubleshooting

| Symptom | Fix |
|---|---|
| Other devices cannot open the page | Check same Wi‑Fi, correct IP, firewall rule, backend/`vite` listening on `0.0.0.0` |
| Page loads but API calls fail | Open devtools → Network. Confirm `CLIENT_URL`/`ALLOWED_ORIGINS` or `ALLOW_LAN_ORIGINS=true`; the origin must be a private LAN address |
| "Location permission denied" | The page is HTTP on a LAN IP. Set up HTTPS (section 4) or enter the location manually |
| Socket "Reconnecting" forever | Backend stopped, firewall, or wrong `VITE_SOCKET_URL`. Check `https://<IP>:5000/api/health` |
| Login works on host but not phone | Phone is calling its own `localhost`? Clear `VITE_API_URL` or keep it as localhost (the app rewrites it) and rebuild |
| Mongo connection refused | Start MongoDB on the host; confirm `MONGODB_URI` uses `127.0.0.1` |
| Different devices see different data | Each device is running its own backend/database. Only the host should run the server; clients just open its URL |
| PWA install button missing | Requires HTTPS (or localhost) and a production build |
