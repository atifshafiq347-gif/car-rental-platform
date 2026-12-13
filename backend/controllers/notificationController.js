import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import PushSubscription from "../models/PushSubscription.js";
import { getVapidPublicKey, isPushConfigured } from "../utils/push.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });

export const getMyNotifications = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = { recipient: req.user._id };
    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, isRead: false }),
    ]);
    return res.json({ status: "SUCCESS", notifications, unreadCount, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const markAsRead = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid notification ID.");
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { returnDocument: "after", runValidators: true }
    );
    if (!notification) return fail(res, 404, "Notification not found.");
    return res.json({ status: "SUCCESS", message: "Notification marked as read.", notification });
  } catch (error) { next(error); }
};

export const markAllAsRead = async (req, res, next) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return res.json({ status: "SUCCESS", message: "All notifications marked as read.", modifiedCount: result.modifiedCount });
  } catch (error) { next(error); }
};

// ---------------------------------------------------------------------------
// Web push (VAPID) subscriptions
// ---------------------------------------------------------------------------

export const getPushConfig = (req, res) => {
  res.json({
    status: "SUCCESS",
    enabled: isPushConfigured(),
    publicKey: getVapidPublicKey(),
  });
};

export const subscribePush = async (req, res, next) => {
  try {
    const subscription = req.body?.subscription;
    const endpoint = String(subscription?.endpoint || "").trim();
    const p256dh = String(subscription?.keys?.p256dh || "").trim();
    const auth = String(subscription?.keys?.auth || "").trim();
    if (!endpoint || !p256dh || !auth) {
      return fail(res, 400, "A valid push subscription with endpoint and keys is required.");
    }
    if (!/^https:\/\//i.test(endpoint)) return fail(res, 400, "Push endpoint must be an HTTPS URL.");
    if (!isPushConfigured()) {
      return fail(res, 503, "Push notifications are not configured on this server.");
    }
    const existing = await PushSubscription.findOne({ endpoint });
    if (existing && String(existing.user) !== String(req.user._id)) {
      return fail(res, 409, "This browser subscription is already registered to another account.");
    }
    await PushSubscription.findOneAndUpdate(
      { endpoint, user: req.user._id },
      {
        $set: {
          keys: { p256dh: p256dh.slice(0, 500), auth: auth.slice(0, 500) },
          userAgent: String(req.headers["user-agent"] || "").slice(0, 300),
        },
      },
      { upsert: true, returnDocument: "after" }
    );
    return res.status(201).json({ status: "SUCCESS", message: "Push notifications enabled for this device." });
  } catch (error) { next(error); }
};

export const unsubscribePush = async (req, res, next) => {
  try {
    const endpoint = String(req.body?.endpoint || "").trim();
    if (!endpoint) return fail(res, 400, "A push endpoint is required.");
    await PushSubscription.deleteOne({ endpoint, user: req.user._id });
    return res.json({ status: "SUCCESS", message: "Push notifications disabled for this device." });
  } catch (error) { next(error); }
};
