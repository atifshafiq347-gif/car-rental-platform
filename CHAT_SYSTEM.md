# Chat System

Private real-time messaging between the customer and the assigned driver, one conversation per booking.

## 1. Model

```text
ChatConversation (unique booking)
 ├── customer, driver, participants[]
 ├── lastMessageAt, lastMessagePreview
 └── ChatMessage (many)
      ├── sender, senderRole: customer | driver
      ├── body (≤ 1000 chars)
      ├── deliveredAt, readAt
      └── timestamps
```

A conversation is created atomically (`upsert`) when a driver **accepts** an assignment. If the booking is later reassigned, the conversation is re-pointed to the new driver and participants are extended; the previous driver loses access because every request checks `booking.driver`.

## 2. Authorization

- Only the booking's customer and the **currently assigned** driver can read or send messages.
- Owners and admins cannot read customer–driver chat.
- Every socket event re-validates the booking relationship server-side; joining a room without authorization returns `FORBIDDEN`.
- The database is the source of truth; the socket is only a transport.

## 3. Realtime events

| Direction | Event | Payload |
|---|---|---|
| client → server | `chat:send` | `{ bookingId, body, clientId? }` → ack `{ ok, message }` |
| client → server | `chat:typing` | `{ bookingId, typing }` |
| client → server | `chat:read` | `{ bookingId }` |
| server → client | `chat:message` | `{ _id, bookingId, sender, senderRole, body, deliveredAt, readAt, createdAt, clientId }` |
| server → client | `chat:typing` | `{ bookingId, userId, name, typing }` |
| server → client | `chat:read` | `{ bookingId, reader, readAt }` |
| server → client | `chat:presence` | `{ bookingId, userId, online }` |
| server → user | `chat:notify` | `{ bookingId, preview, senderName }` |

## 4. REST fallback and history

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/chat/conversations` | All threads for the signed-in customer/driver |
| GET | `/api/chat/booking/:bookingId?limit=&before=` | Paginated history |
| POST | `/api/chat/booking/:bookingId/messages` | Send when offline (rate limited) |
| PATCH | `/api/chat/booking/:bookingId/read` | Mark incoming messages read |

## 5. Limits and abuse protection

- Message length 1–1000 characters, trimmed.
- Socket: 8 messages / 10 s per connection; REST: 10 / 10 s per client.
- Typing events are throttled client-side and never persisted.
- Payloads are capped at 100 KB per socket frame.
- HTML is never rendered: React escapes message bodies as text.

## 6. UX

The `ChatPanel` component provides:

- Real-time messages with day separators and timestamps.
- Sent / delivered / read ticks (pending and failed states).
- Typing indicator and online/offline presence.
- Unread badges in the conversation list.
- Quick replies: waiting at pickup, arriving, arrived, share location, running late, trip started (English and Urdu catalogs).
- Auto-scroll, keyboard send (Enter), 1000-character counter.
- Mobile-friendly fixed-height layout with a sticky composer.
- Automatic reconnect and HTTP fallback when the socket is offline.

## 7. Where it appears

- Customer: `/active-trip` and booking chat once a driver is assigned.
- Driver: `/driver/messages`, `/driver/active-trip`, driver overview.
- Admin/owner: not exposed (privacy), except assignment status.

## 8. Tests

The driver-flow test verifies that the customer can open the thread, send a message, the driver can read it, and an unrelated customer receives `403`. A socket-level test requires a running server and a valid account token; the event handlers validate every payload and return structured ack errors (`FORBIDDEN`, `RATE_LIMITED`, `INVALID_MESSAGE`, `NO_CONVERSATION`).
