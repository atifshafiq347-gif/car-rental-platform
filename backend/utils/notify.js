import Notification from "../models/Notification.js";
import { emitToUser } from "../realtime/socket.js";
import { sendPushToUser } from "./push.js";

function pushUrlFor(type, relatedEntityType) {
  if (type === "driver_assignment" || type === "driver_decision") return "/driver/assignments";
  if (type === "driver_approval") return "/driver";
  if (type === "chat_message") return "/active-trip";
  if (type === "emergency") return "/admin/complaints";
  if (type === "owner_approval") return "/owner/dashboard";
  if (type === "booking_request" || type === "booking_decision" || relatedEntityType === "booking") {
    return "/my-bookings";
  }
  return "/";
}

/**
 * Persists a notification and pushes it to every connected device of the
 * recipient. Realtime delivery is best-effort; the database row is the source
 * of truth so the bell keeps working after reconnects.
 */
export async function createNotification({
  recipient,
  title,
  message,
  type = "system",
  relatedEntityType,
  relatedEntityId,
}) {
  if (!recipient) return null;
  const notification = await Notification.create({
    recipient,
    title,
    message,
    type,
    relatedEntityType,
    relatedEntityId,
  });
  emitToUser(recipient, "notification:new", {
    _id: String(notification._id),
    title,
    message,
    type,
    createdAt: notification.createdAt,
    isRead: false,
  });
  // Browser push reaches devices even when the tab is closed. Best-effort:
  // failures or missing VAPID keys never affect the API response.
  sendPushToUser(recipient, {
    title,
    body: message,
    url: pushUrlFor(type, relatedEntityType),
    tag: String(notification._id),
  }).catch(() => {});
  return notification;
}
