# Push Notifications

Browser push notifications for ride offers, approvals, bookings, payments, chat and emergencies, using the standard Web Push protocol with VAPID keys.

## 1. How it works

```text
Notification created (any controller)
        │
        ├── MongoDB Notification row (source of truth, bell inbox)
        ├── Socket.IO `notification:new` (open tab, instant)
        └── sendPushToUser()
              └── web-push + VAPID ──► browser push service
                                        └── service worker `push` event
                                              └── showNotification()
                                                    └── click → opens the right page
```

- `PushSubscription` stores one row per browser endpoint: `user`, `endpoint` (unique), `keys.p256dh`, `keys.auth`, user agent and last use.
- Expired subscriptions (`404`/`410` from the push service) are deleted automatically.
- If VAPID keys are missing, push is reported as disabled and in-app notifications keep working.

## 2. Configuration

Generate a key pair (the private key must never be committed):

```powershell
cd backend
npx web-push generate-vapid-keys
```

Add to `backend/.env`:

```ini
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:support@driveeasy.local
```

Restart the backend. It logs `Web push (VAPID) enabled`. The **public** key is exposed to the browser through `GET /api/notifications/push/config`; the private key stays on the server.

Push requires:

1. HTTPS (or localhost) and the **production build** so the service worker is active.
2. Notification permission granted by the user.

## 3. Enabling on a device

Sign in, open **Profile → Notifications** (customers) or **Driver hub → Settings** (drivers), and turn on *Enable push notifications*. The app registers the service worker, subscribes through `PushManager`, and sends the subscription to the backend.

## 4. API

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/notifications/push/config` | signed-in | `{ enabled, publicKey }` |
| POST | `/api/notifications/push/subscribe` | signed-in | `{ subscription: { endpoint, keys: { p256dh, auth } } }` |
| DELETE | `/api/notifications/push/subscribe` | signed-in | `{ endpoint }` removes this device |

## 5. Service worker

`frontend/public/sw.js` handles `push` (renders the notification) and `notificationclick` (focuses an existing tab and navigates, or opens a new one). The payload is `{ title, body, url, tag }`; the backend picks the destination from the notification type (driver assignments, bookings, active trip, admin SOS page).

## 6. Security

- Subscriptions are bound to the authenticated user; a user can only delete their own endpoint.
- Endpoints must be HTTPS URLs.
- The private VAPID key exists only in `backend/.env` (git-ignored).
- Notification bodies contain no secrets; they are short summaries that link back to the authenticated page.

## 7. Testing

- Automated: config endpoint, invalid-subscription rejection, subscribe/unsubscribe lifecycle (in `npm run test:driver-flow`).
- Manual: install the production build over HTTPS, enable push, close the tab, trigger an event (e.g. admin approves a driver or assigns a ride) and confirm the OS notification appears and opens the right page.
