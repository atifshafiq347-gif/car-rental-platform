import mongoose from "mongoose";

import EmergencyAlert from "../models/EmergencyAlert.js";
import Booking from "../models/Booking.js";
import Trip from "../models/Trip.js";
import User from "../models/User.js";
import { createNotification } from "../utils/notify.js";
import { emitToAdmins } from "../realtime/socket.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });

export const createEmergencyAlert = async (req, res, next) => {
  try {
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);

    // An alert may only reference a booking/trip the caller actually belongs to.
    let bookingId;
    if (req.body.bookingId !== undefined && req.body.bookingId !== "") {
      if (!mongoose.isValidObjectId(req.body.bookingId)) return fail(res, 400, "Invalid booking ID.");
      const booking = await Booking.findOne({
        _id: req.body.bookingId,
        $or: [{ user: req.user._id }, { driver: req.user._id }],
      }).select("_id");
      if (!booking) return fail(res, 403, "You can only attach an emergency alert to your own booking.");
      bookingId = booking._id;
    }

    let tripId;
    if (req.body.tripId !== undefined && req.body.tripId !== "") {
      if (!mongoose.isValidObjectId(req.body.tripId)) return fail(res, 400, "Invalid trip ID.");
      const trip = await Trip.findOne({
        _id: req.body.tripId,
        $or: [{ customer: req.user._id }, { driver: req.user._id }],
      }).select("_id");
      if (!trip) return fail(res, 403, "You can only attach an emergency alert to your own trip.");
      tripId = trip._id;
    }

    const alert = await EmergencyAlert.create({
      user: req.user._id,
      role: ["customer", "driver", "owner"].includes(req.user.role) ? req.user.role : "customer",
      booking: bookingId,
      trip: tripId,
      message: String(req.body.message || "").trim().slice(0, 1000),
      location: {
        ...(Number.isFinite(lat) && lat >= -90 && lat <= 90 ? { lat } : {}),
        ...(Number.isFinite(lng) && lng >= -180 && lng <= 180 ? { lng } : {}),
        address: String(req.body.address || "").trim().slice(0, 300),
      },
    });

    const admins = await User.find({ role: "admin" }).select("_id");
    await Promise.all(
      admins.map((admin) =>
        createNotification({
          recipient: admin._id,
          title: "Emergency SOS",
          message: `${req.user.name} triggered an emergency alert${alert.message ? `: ${alert.message}` : "."}`,
          type: "emergency",
          relatedEntityType: "user",
          relatedEntityId: req.user._id,
        })
      )
    );
    emitToAdmins("emergency:new", {
      alertId: alert._id,
      userId: req.user._id,
      name: req.user.name,
      role: alert.role,
      message: alert.message,
      location: alert.location,
      createdAt: alert.createdAt,
    });
    return res.status(201).json({
      status: "SUCCESS",
      message: "Emergency alert sent to the platform team. Stay safe.",
      alert,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyEmergencyAlerts = async (req, res, next) => {
  try {
    const alerts = await EmergencyAlert.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20);
    return res.json({ status: "SUCCESS", alerts });
  } catch (error) {
    return next(error);
  }
};

export const getAllEmergencyAlerts = async (req, res, next) => {
  try {
    const filter = {};
    if (["open", "acknowledged", "resolved"].includes(req.query.status)) filter.status = req.query.status;
    const alerts = await EmergencyAlert.find(filter)
      .populate("user", "name email phone role")
      .populate("booking", "_id status pickupLocation dropoffLocation")
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json({ status: "SUCCESS", alerts });
  } catch (error) {
    return next(error);
  }
};

export const updateEmergencyAlert = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid alert ID.");
    const status = req.body.status;
    if (!["acknowledged", "resolved"].includes(status)) {
      return fail(res, 400, "Status must be acknowledged or resolved.");
    }
    const update = {
      status,
      adminNotes: String(req.body.adminNotes || "").trim().slice(0, 1000),
    };
    if (status === "acknowledged") {
      update.acknowledgedBy = req.user._id;
      update.acknowledgedAt = new Date();
    } else {
      update.resolvedBy = req.user._id;
      update.resolvedAt = new Date();
    }
    const alert = await EmergencyAlert.findByIdAndUpdate(req.params.id, { $set: update }, { returnDocument: "after" });
    if (!alert) return fail(res, 404, "Alert not found.");
    await createNotification({
      recipient: alert.user,
      title: `Emergency alert ${status}`,
      message:
        status === "acknowledged"
          ? "Our safety team has acknowledged your alert and is responding."
          : "Your emergency alert has been marked resolved. Contact support if you still need help.",
      type: "emergency",
      relatedEntityType: "user",
      relatedEntityId: alert.user,
    });
    return res.json({ status: "SUCCESS", message: `Alert ${status}.`, alert });
  } catch (error) {
    return next(error);
  }
};
