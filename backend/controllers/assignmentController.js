import mongoose from "mongoose";

import Booking from "../models/Booking.js";
import DriverAssignment from "../models/DriverAssignment.js";
import DriverProfile from "../models/DriverProfile.js";
import Payment from "../models/Payment.js";
import Trip from "../models/Trip.js";
import User from "../models/User.js";
import { createNotification } from "../utils/notify.js";
import { emitToUser } from "../realtime/socket.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });
const ACTIVE_TRIP_STATUSES = ["assigned", "accepted", "arriving", "in_progress"];
const OFFER_TTL_MS = 10 * 60 * 1000;

async function assertBookingEligible(booking) {
  if (!booking) return "Booking not found.";
  if (booking.bookingType !== "with_driver") return "This booking did not request a driver.";
  if (booking.status !== "confirmed") return "Only confirmed bookings can receive a driver.";
  if (booking.status === "cancelled") return "This booking was cancelled.";
  if (booking.paymentStatus !== "paid") {
    const paidPayment = await Payment.findOne({
      booking: booking._id,
      $or: [{ status: "succeeded" }, { method: "cash", status: "pending" }],
    }).select("_id");
    if (!paidPayment) return "The customer must complete payment before a driver is assigned.";
  }
  const activeAssignment = await DriverAssignment.findOne({
    booking: booking._id,
    status: { $in: ["offered", "accepted"] },
  }).select("_id");
  if (activeAssignment) return "This booking already has an active driver assignment.";
  const activeTrip = await Trip.findOne({
    booking: booking._id,
    status: { $in: ACTIVE_TRIP_STATUSES },
  }).select("_id");
  if (activeTrip) return "This booking already has an active trip.";
  return null;
}

export const createAssignment = async (req, res, next) => {
  try {
    const { bookingId, driverId, note = "" } = req.body;
    if (!mongoose.isValidObjectId(bookingId) || !mongoose.isValidObjectId(driverId)) {
      return fail(res, 400, "Valid bookingId and driverId are required.");
    }
    const booking = await Booking.findById(bookingId);
    if (!booking) return fail(res, 404, "Booking not found.");
    if (req.user.role === "owner" && String(booking.owner) !== String(req.user._id)) {
      return fail(res, 403, "You can only assign drivers to your own bookings.");
    }
    if (!["admin", "owner"].includes(req.user.role)) {
      return fail(res, 403, "Only an admin or the car owner can assign drivers.");
    }
    const eligibilityError = await assertBookingEligible(booking);
    if (eligibilityError) return fail(res, 409, eligibilityError);

    const driverUser = await User.findById(driverId).select("name role isBlocked");
    if (!driverUser || driverUser.role !== "driver") return fail(res, 404, "Driver not found.");
    if (driverUser.isBlocked) return fail(res, 409, "This driver account is blocked.");
    const profile = await DriverProfile.findOne({ user: driverId });
    if (!profile || profile.approvalStatus !== "approved") {
      return fail(res, 409, "Only approved drivers can be assigned.");
    }
    if (!profile.isOnline || profile.availability !== "available") {
      return fail(res, 409, "This driver is not currently available.");
    }
    const activeTrip = await Trip.findOne({
      driver: driverId,
      status: { $in: ACTIVE_TRIP_STATUSES },
    }).select("_id");
    if (activeTrip) return fail(res, 409, "This driver is already on an active trip.");

    let assignment;
    try {
      assignment = await DriverAssignment.create({
        booking: booking._id,
        driver: driverId,
        car: booking.car,
        owner: booking.owner,
        assignedBy: req.user._id,
        assignedByRole: req.user.role,
        note: String(note).trim().slice(0, 500),
        respondBy: new Date(Date.now() + OFFER_TTL_MS),
      });
    } catch (error) {
      if (error?.code === 11000) {
        return fail(res, 409, "This booking already has an active driver assignment.");
      }
      throw error;
    }

    await createNotification({
      recipient: driverId,
      title: "New ride assignment",
      message: `A ${booking.bookingType === "with_driver" ? "driver" : "rental"} assignment is available for booking ${String(booking._id).slice(-6).toUpperCase()}. Accept or decline from your dashboard.`,
      type: "driver_assignment",
      relatedEntityType: "driver_assignment",
      relatedEntityId: assignment._id,
    });
    emitToUser(driverId, "assignment:offered", {
      assignmentId: assignment._id,
      bookingId: booking._id,
      pickupLocation: booking.pickupLocation,
      startDate: booking.startDate,
      driverFee: booking.driverFee,
      respondBy: assignment.respondBy,
    });

    return res.status(201).json({
      status: "SUCCESS",
      message: "Driver offer sent. The driver has 10 minutes to respond.",
      assignment,
    });
  } catch (error) {
    return next(error);
  }
};

export const cancelAssignment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid assignment ID.");
    const assignment = await DriverAssignment.findById(req.params.id).populate("booking");
    if (!assignment) return fail(res, 404, "Assignment not found.");
    if (req.user.role === "owner" && String(assignment.owner) !== String(req.user._id)) {
      return fail(res, 403, "You can only manage assignments for your own cars.");
    }
    if (!["admin", "owner"].includes(req.user.role)) {
      return fail(res, 403, "Only an admin or the car owner can cancel assignments.");
    }
    if (!["offered", "accepted"].includes(assignment.status)) {
      return fail(res, 400, "Only an open or accepted assignment can be cancelled.");
    }
    if (assignment.status === "accepted") {
      const trip = await Trip.findOne({
        booking: assignment.booking,
        status: { $in: ACTIVE_TRIP_STATUSES },
      }).select("_id");
      if (trip) {
        return fail(res, 409, "Cancel the active trip before cancelling this assignment.");
      }
    }
    const updated = await DriverAssignment.findOneAndUpdate(
      { _id: assignment._id, status: assignment.status },
      { $set: { status: "cancelled", respondedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!updated) return fail(res, 409, "Assignment already changed.");
    if (assignment.status === "accepted") {
      await Booking.updateOne({ _id: assignment.booking }, { $set: { driver: null } });
      await DriverProfile.updateOne(
        { user: assignment.driver },
        [{ $set: { availability: { $cond: ["$isOnline", "available", "offline"] } } }],
        { updatePipeline: true }
      );
    }
    await createNotification({
      recipient: assignment.driver,
      title: "Assignment cancelled",
      message: "A ride assignment was cancelled by the dispatcher.",
      type: "driver_decision",
      relatedEntityType: "driver_assignment",
      relatedEntityId: assignment._id,
    });
    emitToUser(assignment.driver, "assignment:cancelled", { assignmentId: assignment._id });
    return res.json({ status: "SUCCESS", message: "Assignment cancelled.", assignment: updated });
  } catch (error) {
    return next(error);
  }
};

export const getBookingAssignment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) return fail(res, 400, "Invalid booking ID.");
    const booking = await Booking.findById(req.params.bookingId).select("user owner driver");
    if (!booking) return fail(res, 404, "Booking not found.");
    const isAdmin = req.user.role === "admin";
    const isOwner = String(booking.owner) === String(req.user._id);
    const isCustomer = String(booking.user) === String(req.user._id);
    if (!isAdmin && !isOwner && !isCustomer) return fail(res, 403, "You cannot view this assignment.");

    const assignment = await DriverAssignment.findOne({
      booking: booking._id,
      status: { $in: ["offered", "accepted"] },
    })
      .populate("driver", "name avatar phone")
      .populate("assignedBy", "name role")
      .lean();
    if (!assignment) return res.json({ status: "SUCCESS", assignment: null });
    if (isCustomer && assignment.status !== "accepted") {
      return res.json({
        status: "SUCCESS",
        assignment: { _id: assignment._id, status: assignment.status },
      });
    }
    return res.json({ status: "SUCCESS", assignment });
  } catch (error) {
    return next(error);
  }
};
