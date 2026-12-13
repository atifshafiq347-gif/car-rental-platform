# Live Tracking

Real-time driver location for a with-driver trip, built on Socket.IO, the browser Geolocation API and Leaflet/OpenStreetMap.

## 1. Architecture

```
Driver phone                         Backend (Socket.IO)                    Customer phone
┌──────────────────┐   location:update   ┌───────────────────────┐   location:update   ┌──────────────────┐
│ Geolocation watch │ ──────────────────► │ JWT-authenticated      │ ──────────────────► │ booking room only │
│ throttle 3 s      │                     │ socket                 │                     │ Leaflet map update│
└──────────────────┘                     │ authorization + limits │                     └──────────────────┘
                                         │ Trip.lastLocation      │
                                         │ LocationUpdate (TTL 24h)│
                                         │ DriverProfile location │
                                         └───────────────────────┘
```

- **Maps:** Leaflet.js + OpenStreetMap tiles (no API key).
- **Routing:** OSRM at `VITE_ROUTING_URL` (default public demo; point it at a self-hosted OSRM for offline LAN routing), with a road-factored straight-line distance/ETA fallback when unreachable.
- **Transport:** Socket.IO for live updates, REST fallback when the socket is down.

## 2. Security and privacy

- Socket connections require a valid JWT (`handshake.auth.token`). Blocked accounts are rejected.
- Every socket joins its personal room `user:<id>`. Booking rooms (`booking:<bookingId>`) are joined only after a server-side check: the booking's customer, its owner, its assigned driver, an accepted driver or an admin.
- Location broadcasts go only to the booking room (and the admin monitoring room for authorized admins). Coordinates are never broadcast globally.
- A customer cannot join another customer's booking room; the server returns `FORBIDDEN`.
- Customers only see the assigned driver. Drivers cannot read other drivers' trips.
- Sharing stops when the trip completes or is cancelled: the client stops the watch and the server emits `location:sharing_stopped`.
- Only the latest location is kept on `Trip`/`DriverProfile`. Breadcrumbs are short-lived: `LocationUpdate` documents have a **24-hour TTL index**, so no long-term movement history is stored.

## 3. Rate limits and validation

- Driver location: **1 update per 3 seconds** (socket and REST fallback).
- Coordinates must be numeric and within lat −90..90 / lng −180..180.
- Heading 0–360, speed 0–400, accuracy 0–10000 are clamped.
- Only the driver on an active trip (`accepted`, `arriving`, `in_progress`) can send updates.
- Chat is limited separately (see CHAT_SYSTEM.md).

## 4. Socket events

| Direction | Event | Payload |
|---|---|---|
| client → server | `booking:join` | `{ bookingId }` → ack `{ ok, viewerRole, trip, presence }` |
| client → server | `booking:leave` | `{ bookingId }` |
| client → server | `location:update` | `{ bookingId, lat, lng, heading, speed, accuracy }` → ack |
| server → client | `location:update` | `{ bookingId, driverId, lat, lng, heading, speed, updatedAt }` |
| server → client | `location:sharing_stopped` | `{ bookingId, reason }` |
| server → client | `trip:update` | `{ trip }` |
| server → client | `driver:assigned` | `{ bookingId, driver, trip }` |
| server → client | `trip:pickup_verified` | `{ bookingId }` |
| server → admin | `driver:location` | driver position for the admin live map |

Reconnection is automatic (Socket.IO backoff, 0.8–8 s, unlimited attempts, 20 s ping timeout, connection-state recovery for 2 minutes). Screens re-join their rooms on every reconnect.

## 5. REST fallback

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/trips/:id/location` | Driver pushes a position when the socket is unavailable |
| GET | `/api/trips/:id/location` | Authorized customer/driver/owner/admin reads the last position + recent trail |

## 6. GPS requirements

Browsers only expose geolocation in a secure context:

- `https://...` (including LAN HTTPS), or
- `http://localhost`.

On plain `http://192.168.x.x` phones will deny GPS. The UI explains this and still lets users enter pickup/destination manually. See [LAN_SETUP.md](./LAN_SETUP.md) §4 for making a locally trusted certificate with mkcert.

## 7. Customer experience

`/active-trip` shows the driver's live position, pickup and destination on the map, remaining distance and ETA, trip progress, driver card, chat, pickup pass (6-digit code + QR), rental agreement, cancellation and SOS.

## 8. Driver experience

`/driver/active-trip` and `/driver/map` provide the map, external navigation link, sharing toggle with permission controls, pickup verification (6-digit code or camera QR scan with jsQR), status controls and SOS. `driver-auto-share` in Settings starts sharing automatically for each trip.
