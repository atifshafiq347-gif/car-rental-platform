import { Server } from "socket.io";

import User from "../models/User.js";
import Booking from "../models/Booking.js";
import Trip from "../models/Trip.js";
import DriverAssignment from "../models/DriverAssignment.js";
import ChatConversation from "../models/ChatConversation.js";
import ChatMessage from "../models/ChatMessage.js";
import LocationUpdate from "../models/LocationUpdate.js";
import DriverProfile from "../models/DriverProfile.js";
import { corsOrigin } from "../config/origins.js";
import { verifyToken } from "../utils/generateToken.js";
import { recordSecurityEvent } from "../utils/securityLog.js";

let io = null;
// userId -> Set of connected socket ids (a user may have phone + laptop open).
const onlineUsers = new Map();
const ACTIVE_TRIP_STATUSES = ["accepted", "arriving", "in_progress"];

export function getIO() {
  return io;
}

export function isUserOnline(userId) {
  return (onlineUsers.get(String(userId))?.size || 0) > 0;
}

/** Aggregate presence for the protected server dashboard (no identities). */
export function getRealtimeStats() {
  let connectedSockets = 0;
  for (const sockets of onlineUsers.values()) connectedSockets += sockets.size;
  return { onlineUsers: onlineUsers.size, connectedSockets };
}

export function emitToUser(userId, event, payload) {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitToBooking(bookingId, event, payload) {
  if (!io || !bookingId) return;
  io.to(`booking:${String(bookingId)}`).emit(event, payload);
}

export function emitToAdmins(event, payload) {
  if (!io) return;
  io.to("admin:live").emit(event, payload);
}

/** Force-disconnect every live socket of a user (block/suspend/revoke). */
export function disconnectUser(userId) {
  if (!io || !userId) return 0;
  const room = io.sockets.adapter.rooms.get(`user:${String(userId)}`);
  if (!room) return 0;
  let count = 0;
  for (const socketId of [...room]) {
    const target = io.sockets.sockets.get(socketId);
    if (target) {
      target.disconnect(true);
      count += 1;
    }
  }
  return count;
}

function addOnline(userId, socketId) {
  const key = String(userId);
  if (!onlineUsers.has(key)) onlineUsers.set(key, new Set());
  onlineUsers.get(key).add(socketId);
}

function removeOnline(userId, socketId) {
  const key = String(userId);
  const set = onlineUsers.get(key);
  if (!set) return;
  set.delete(socketId);
  if (!set.size) onlineUsers.delete(key);
}

function readToken(socket) {
  const authToken = socket.handshake.auth?.token;
  if (authToken) return String(authToken).replace(/^Bearer\s+/i, "");
  const header = socket.handshake.headers?.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return null;
}

/** Checks that this user may see/track/chat about this booking. */
async function authorizeBooking(user, bookingId) {
  if (!bookingId || !/^[a-f\d]{24}$/i.test(String(bookingId))) return null;
  const booking = await Booking.findById(bookingId).select(
    "user owner driver car status bookingType"
  );
  if (!booking) return null;

  const userId = String(user._id);
  if (user.role === "admin") return { booking, viewerRole: "admin" };
  if (String(booking.user) === userId) return { booking, viewerRole: "customer" };
  if (String(booking.owner) === userId) return { booking, viewerRole: "owner" };
  if (booking.driver && String(booking.driver) === userId) {
    return { booking, viewerRole: "driver" };
  }
  const assignment = await DriverAssignment.findOne({
    booking: booking._id,
    driver: user._id,
    status: "accepted",
  }).select("_id");
  if (assignment) return { booking, viewerRole: "driver" };
  return null;
}

function makeRateLimiter(limit, windowMs) {
  let timestamps = [];
  return () => {
    const now = Date.now();
    timestamps = timestamps.filter((time) => now - time < windowMs);
    if (timestamps.length >= limit) return false;
    timestamps.push(now);
    return true;
  };
}

const validLat = (value) => Number.isFinite(value) && value >= -90 && value <= 90;
const validLng = (value) => Number.isFinite(value) && value >= -180 && value <= 180;

export async function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: corsOrigin, credentials: true },
    // LAN clients can be slow; allow generous but bounded payloads.
    maxHttpBufferSize: 1e5,
    pingInterval: 25000,
    pingTimeout: 20000,
    // Reconnect recovery keeps rooms/data for up to 2 minutes, but must never
    // skip the JWT middleware: a blocked or revoked user could otherwise
    // restore their previous rooms without being re-checked.
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60 * 1000, skipMiddlewares: false },
  });

  // Optional horizontal scaling: with REDIS_URL set, multiple backend
  // processes share rooms and broadcasts through Redis. Without it the
  // single-process setup used on one LAN host continues to work unchanged.
  if (process.env.REDIS_URL) {
    try {
      const [{ createAdapter }, { createClient }] = await Promise.all([
        import("@socket.io/redis-adapter"),
        import("redis"),
      ]);
      const pubClient = createClient({
        url: process.env.REDIS_URL,
        socket: { connectTimeout: 3000, reconnectStrategy: false },
      });
      pubClient.on("error", () => {});
      const subClient = pubClient.duplicate();
      subClient.on("error", () => {});
      await Promise.all([pubClient.connect(), subClient.connect()]);
      io.adapter(createAdapter(pubClient, subClient));
      console.log("Socket.IO Redis adapter enabled (multi-process scaling).");
    } catch (error) {
      console.warn(`Redis adapter disabled: ${error.message}. Continuing with a single process.`);
    }
  }

  io.use(async (socket, next) => {
    const reject = (code) => {
      recordSecurityEvent("SOCKET_AUTH_FAILED", socket.request, { reason: code });
      return next(new Error(code));
    };
    try {
      const token = readToken(socket);
      if (!token) return reject("AUTH_REQUIRED");
      if (!process.env.JWT_SECRET) return reject("SERVER_MISCONFIGURED");
      const decoded = verifyToken(token);
      const userId = decoded.id || decoded.userId;
      if (!userId) return reject("INVALID_TOKEN");
      const user = await User.findById(userId).select("name role isBlocked tokenVersion");
      if (!user) return reject("ACCOUNT_NOT_FOUND");
      if (Number(decoded.tv || 0) !== Number(user.tokenVersion || 0)) {
        return reject("SESSION_REVOKED");
      }
      if (user.isBlocked) return reject("ACCOUNT_BLOCKED");
      socket.data.user = { _id: String(user._id), name: user.name, role: user.role };
      return next();
    } catch (error) {
      if (error.name === "TokenExpiredError") return reject("TOKEN_EXPIRED");
      return reject("INVALID_TOKEN");
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;
    const joinedBookings = new Set();
    // Private chat room: only the current customer and driver join it, so an
    // owner/admin who can see the booking room cannot read the chat.
    const joinedChatBookings = new Set();
    addOnline(user._id, socket.id);
    socket.join(`user:${user._id}`);
    if (user.role === "admin") socket.join("admin:live");

    // Presence for chat partners inside the private chat room.
    const announcePresence = (bookingId, online) => {
      socket
        .to(`chat:${bookingId}`)
        .emit("chat:presence", { bookingId, userId: user._id, online });
    };

    socket.on("booking:join", async (payload, ack) => {
      try {
        const access = await authorizeBooking({ _id: user._id, role: user.role }, payload?.bookingId);
        if (!access) return ack?.({ ok: false, error: "FORBIDDEN" });
        const bookingId = String(access.booking._id);
        socket.join(`booking:${bookingId}`);
        joinedBookings.add(bookingId);

        // Only the two chat participants get the private chat room.
        if (["customer", "driver"].includes(access.viewerRole)) {
          socket.join(`chat:${bookingId}`);
          joinedChatBookings.add(bookingId);
          announcePresence(bookingId, true);
        }

        const trip = await Trip.findOne({ booking: access.booking._id })
          .select("-pickupCode")
          .lean();
        const presence = {};
        if (access.booking.user) presence.customer = isUserOnline(access.booking.user);
        if (access.booking.driver) presence.driver = isUserOnline(access.booking.driver);

        return ack?.({ ok: true, viewerRole: access.viewerRole, trip, presence });
      } catch {
        return ack?.({ ok: false, error: "SERVER_ERROR" });
      }
    });

    socket.on("booking:leave", (payload) => {
      const bookingId = String(payload?.bookingId || "");
      // Only leave rooms this socket actually joined; otherwise any socket
      // could spoof presence events into arbitrary booking rooms.
      if (!bookingId || !joinedBookings.has(bookingId)) return;
      socket.leave(`booking:${bookingId}`);
      joinedBookings.delete(bookingId);
      const wasChatMember = joinedChatBookings.delete(bookingId);
      socket.leave(`chat:${bookingId}`);
      if (wasChatMember) announcePresence(bookingId, false);
    });

    const locationAllowed = makeRateLimiter(1, 3000);
    socket.on("location:update", async (payload, ack) => {
      try {
        if (user.role !== "driver") return ack?.({ ok: false, error: "DRIVER_ONLY" });
        if (!locationAllowed()) return ack?.({ ok: false, error: "RATE_LIMITED" });
        const lat = Number(payload?.lat);
        const lng = Number(payload?.lng);
        if (!validLat(lat) || !validLng(lng)) return ack?.({ ok: false, error: "INVALID_COORDINATES" });

        const bookingId = String(payload?.bookingId || "");
        const trip = await Trip.findOne({ booking: bookingId, driver: user._id }).select(
          "_id booking status driver"
        );
        if (!trip || !ACTIVE_TRIP_STATUSES.includes(trip.status)) {
          return ack?.({ ok: false, error: "NO_ACTIVE_TRIP" });
        }
        const heading = Number(payload?.heading);
        const speed = Number(payload?.speed);
        const accuracy = Number(payload?.accuracy);
        const update = {
          lat,
          lng,
          heading: Number.isFinite(heading) ? Math.min(360, Math.max(0, heading)) : 0,
          speed: Number.isFinite(speed) ? Math.max(0, Math.min(400, speed)) : 0,
          accuracy: Number.isFinite(accuracy) ? Math.max(0, Math.min(10000, accuracy)) : 0,
          updatedAt: new Date(),
        };

        await Promise.all([
          LocationUpdate.create({
            booking: trip.booking,
            driver: user._id,
            trip: trip._id,
            lat,
            lng,
            heading: update.heading,
            speed: update.speed,
            accuracy: update.accuracy,
          }),
          Trip.updateOne({ _id: trip._id }, { $set: { lastLocation: update } }),
          DriverProfile.updateOne(
            { user: user._id },
            {
              $set: {
                "currentLocation.lat": lat,
                "currentLocation.lng": lng,
                "currentLocation.updatedAt": update.updatedAt,
                lastSeenAt: update.updatedAt,
              },
            }
          ),
        ]);

        socket.to(`booking:${bookingId}`).emit("location:update", {
          bookingId,
          ...update,
          driverId: user._id,
        });
        io.to("admin:live").emit("driver:location", {
          bookingId,
          driverId: user._id,
          driverName: user.name,
          ...update,
        });
        return ack?.({ ok: true });
      } catch {
        return ack?.({ ok: false, error: "SERVER_ERROR" });
      }
    });

    const chatAllowed = makeRateLimiter(8, 10000);
    socket.on("chat:send", async (payload, ack) => {
      try {
        if (!chatAllowed()) return ack?.({ ok: false, error: "RATE_LIMITED" });
        const body = String(payload?.body || "").trim();
        if (!body || body.length > 1000) return ack?.({ ok: false, error: "INVALID_MESSAGE" });

        const access = await authorizeBooking({ _id: user._id, role: user.role }, payload?.bookingId);
        if (!access || !["customer", "driver"].includes(access.viewerRole)) {
          return ack?.({ ok: false, error: "FORBIDDEN" });
        }
        const booking = access.booking;
        const conversation = await ChatConversation.findOne({ booking: booking._id });
        if (!conversation) return ack?.({ ok: false, error: "NO_CONVERSATION" });
        const participantIds = conversation.participants.map(String);
        if (!participantIds.includes(user._id)) return ack?.({ ok: false, error: "FORBIDDEN" });

        const recipientId =
          access.viewerRole === "customer" ? String(conversation.driver) : String(conversation.customer);
        const message = await ChatMessage.create({
          conversation: conversation._id,
          booking: booking._id,
          sender: user._id,
          senderRole: access.viewerRole,
          body,
          deliveredAt: isUserOnline(recipientId) ? new Date() : undefined,
        });
        await ChatConversation.updateOne(
          { _id: conversation._id },
          { $set: { lastMessageAt: new Date(), lastMessagePreview: body.slice(0, 140) } }
        );

        const wire = {
          _id: String(message._id),
          bookingId: String(booking._id),
          sender: user._id,
          senderName: user.name,
          senderRole: access.viewerRole,
          body,
          deliveredAt: message.deliveredAt || null,
          readAt: null,
          createdAt: message.createdAt,
          clientId: payload?.clientId ? String(payload.clientId).slice(0, 80) : undefined,
        };
        io.to(`chat:${booking._id}`).emit("chat:message", wire);
        emitToUser(recipientId, "chat:notify", {
          bookingId: String(booking._id),
          preview: body.slice(0, 100),
          senderName: user.name,
        });
        return ack?.({ ok: true, message: wire });
      } catch {
        return ack?.({ ok: false, error: "SERVER_ERROR" });
      }
    });

    socket.on("chat:typing", (payload) => {
      const bookingId = String(payload?.bookingId || "");
      if (!bookingId || !joinedChatBookings.has(bookingId)) return;
      socket.to(`chat:${bookingId}`).emit("chat:typing", {
        bookingId,
        userId: user._id,
        name: user.name,
        typing: Boolean(payload?.typing),
      });
    });

    socket.on("chat:read", async (payload) => {
      try {
        const bookingId = String(payload?.bookingId || "");
        if (!joinedChatBookings.has(bookingId)) return;
        const now = new Date();
        const result = await ChatMessage.updateMany(
          { booking: bookingId, sender: { $ne: user._id }, readAt: null },
          { $set: { readAt: now, deliveredAt: now } }
        );
        if (result.modifiedCount) {
          socket.to(`chat:${bookingId}`).emit("chat:read", {
            bookingId,
            reader: user._id,
            readAt: now,
          });
        }
      } catch {
        // Read receipts are best-effort; never crash the socket.
      }
    });

    socket.on("disconnect", () => {
      removeOnline(user._id, socket.id);
      for (const bookingId of joinedChatBookings) {
        io.to(`chat:${bookingId}`).emit("chat:presence", {
          bookingId,
          userId: user._id,
          online: false,
        });
      }
    });
  });

  return io;
}

export { ACTIVE_TRIP_STATUSES };
