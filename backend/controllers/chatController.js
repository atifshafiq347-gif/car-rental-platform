import mongoose from "mongoose";

import Booking from "../models/Booking.js";
import ChatConversation from "../models/ChatConversation.js";
import ChatMessage from "../models/ChatMessage.js";
import { isUserOnline } from "../realtime/socket.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });

async function conversationForUser(bookingId, user) {
  if (!mongoose.isValidObjectId(bookingId)) return { error: "INVALID_BOOKING" };
  const booking = await Booking.findById(bookingId).select("user driver owner");
  if (!booking) return { error: "BOOKING_NOT_FOUND" };
  const conversation = await ChatConversation.findOne({ booking: bookingId });
  if (!conversation) return { error: "NO_CONVERSATION" };
  const userId = String(user._id);
  const isCustomer = String(booking.user) === userId;
  const isDriver = String(booking.driver) === userId && String(conversation.driver) === userId;
  if (!isCustomer && !isDriver) return { error: "FORBIDDEN" };
  return { booking, conversation, viewerRole: isCustomer ? "customer" : "driver" };
}

export const getConversation = async (req, res, next) => {  try {
    const access = await conversationForUser(req.params.bookingId, req.user);
    if (access.error === "INVALID_BOOKING") return fail(res, 400, "Invalid booking ID.");
    if (access.error === "BOOKING_NOT_FOUND") return fail(res, 404, "Booking not found.");
    if (access.error === "NO_CONVERSATION") return fail(res, 404, "No conversation exists for this booking yet.");
    if (access.error === "FORBIDDEN") return fail(res, 403, "Only the customer and assigned driver can chat.");

    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
    const query = { conversation: access.conversation._id };
    if (req.query.before && mongoose.isValidObjectId(req.query.before)) {
      const before = await ChatMessage.findOne({
        _id: req.query.before,
        conversation: access.conversation._id,
      }).select("createdAt");
      if (before) query.createdAt = { $lt: before.createdAt };
    }
    const messages = await ChatMessage.find(query).sort({ createdAt: -1 }).limit(limit).lean();
    const participantId =
      access.viewerRole === "customer" ? access.conversation.driver : access.conversation.customer;

    return res.json({
      status: "SUCCESS",
      conversation: {
        _id: access.conversation._id,
        bookingId: access.booking._id,
        viewerRole: access.viewerRole,
        peer: { _id: participantId, online: isUserOnline(participantId) },
      },
      messages: messages.reverse(),
    });
  } catch (error) {
    return next(error);
  }
};

export const sendMessageRest = async (req, res, next) => {
  try {
    const access = await conversationForUser(req.params.bookingId, req.user);
    if (access.error === "INVALID_BOOKING") return fail(res, 400, "Invalid booking ID.");
    if (access.error === "BOOKING_NOT_FOUND") return fail(res, 404, "Booking not found.");
    if (access.error === "NO_CONVERSATION") return fail(res, 404, "No conversation exists for this booking yet.");
    if (access.error === "FORBIDDEN") return fail(res, 403, "Only the customer and assigned driver can chat.");

    const body = String(req.body.body || "").trim();
    if (!body) return fail(res, 400, "Message cannot be empty.");
    if (body.length > 1000) return fail(res, 400, "Message must be 1000 characters or fewer.");

    const recipient =
      access.viewerRole === "customer" ? access.conversation.driver : access.conversation.customer;
    const message = await ChatMessage.create({
      conversation: access.conversation._id,
      booking: access.booking._id,
      sender: req.user._id,
      senderRole: access.viewerRole,
      body,
      deliveredAt: isUserOnline(recipient) ? new Date() : undefined,
    });
    await ChatConversation.updateOne(
      { _id: access.conversation._id },
      { $set: { lastMessageAt: new Date(), lastMessagePreview: body.slice(0, 140) } }
    );
    return res.status(201).json({ status: "SUCCESS", message });
  } catch (error) {
    return next(error);
  }
};

export const markConversationRead = async (req, res, next) => {
  try {
    const access = await conversationForUser(req.params.bookingId, req.user);
    if (access.error) return fail(res, 403, "You cannot access this conversation.");
    const now = new Date();
    const result = await ChatMessage.updateMany(
      { conversation: access.conversation._id, sender: { $ne: req.user._id }, readAt: null },
      { $set: { readAt: now, deliveredAt: now } }
    );
    return res.json({ status: "SUCCESS", modifiedCount: result.modifiedCount });
  } catch (error) {
    return next(error);
  }
};

// GET /api/chat/conversations - the signed-in customer's or driver's threads.
export const listConversations = async (req, res, next) => {
  try {
    // Only the current customer and current driver own a thread. `participants`
    // can retain a previous driver after reassignment, so never authorize on it.
    const conversations = await ChatConversation.find({
      $or: [{ customer: req.user._id }, { driver: req.user._id }],
    })
      .populate("booking", "startDate endDate pickupLocation dropoffLocation status totalPrice car")
      .populate("customer", "name avatar")
      .populate("driver", "name avatar")
      .sort({ lastMessageAt: -1 })
      .limit(50)
      .lean();
    const counts = await ChatMessage.aggregate([
      {
        $match: {
          conversation: { $in: conversations.map((item) => item._id) },
          sender: { $ne: req.user._id },
          readAt: null,
        },
      },
      { $group: { _id: "$conversation", unread: { $sum: 1 } } },
    ]);
    const unreadByConversation = new Map(counts.map((row) => [String(row._id), row.unread]));
    return res.json({
      status: "SUCCESS",
      conversations: conversations.map((conversation) => ({
        _id: conversation._id,
        booking: conversation.booking,
        customer: conversation.customer,
        driver: conversation.driver,
        lastMessageAt: conversation.lastMessageAt,
        lastMessagePreview: conversation.lastMessagePreview,
        unread: unreadByConversation.get(String(conversation._id)) || 0,
        peer:
          String(conversation.customer?._id) === String(req.user._id)
            ? conversation.driver
            : conversation.customer,
      })),
    });
  } catch (error) {
    return next(error);
  }
};
