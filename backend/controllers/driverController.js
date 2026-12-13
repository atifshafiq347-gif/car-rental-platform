import mongoose from "mongoose";
import crypto from "node:crypto";

import User from "../models/User.js";
import DriverProfile from "../models/DriverProfile.js";
import DriverAssignment from "../models/DriverAssignment.js";
import DriverReview from "../models/DriverReview.js";
import Trip from "../models/Trip.js";
import Booking from "../models/Booking.js";
import ChatConversation from "../models/ChatConversation.js";
import Notification from "../models/Notification.js";
import { createNotification } from "../utils/notify.js";
import { emitToAdmins, emitToBooking, emitToUser } from "../realtime/socket.js";
import {
  uploadBufferToCloudinary,
  deleteCloudinaryImages,
  serializeDriverDocuments,
} from "../middleware/uploadMiddleware.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });
const roundMoney = (value) => Math.round(Number(value || 0) * 100) / 100;
const ACTIVE_TRIP_STATUSES = ["assigned", "accepted", "arriving", "in_progress"];
const OFFER_TTL_MS = 15 * 60 * 1000;
const DRIVER_SHARE_RATE = Math.min(1, Math.max(0, Number(process.env.DRIVER_SHARE_RATE || 0.8)));

const driverPublicView = (user, profile, { includePhone = false } = {}) => ({
  _id: user?._id,
  name: user?.name || "Driver",
  avatar: user?.avatar || "",
  ...(includePhone ? { phone: user?.phone || "" } : {}),
  ratingAverage: profile?.ratingAverage || 0,
  ratingCount: profile?.ratingCount || 0,
  completedTrips: profile?.completedTrips || 0,
  experienceYears: profile?.experienceYears || 0,
  bio: profile?.bio || "",
  languages: profile?.languages || [],
});

const assignmentView = (assignment) => {
  const booking = assignment.booking || null;
  return {
    _id: assignment._id,
    status: assignment.status,
    note: assignment.note,
    createdAt: assignment.createdAt,
    offeredAt: assignment.offeredAt,
    respondBy: assignment.respondBy,
    booking: booking
      ? {
          _id: booking._id,
          startDate: booking.startDate,
          endDate: booking.endDate,
          status: booking.status,
          paymentStatus: booking.paymentStatus,
          bookingType: booking.bookingType,
          pickupLocation: booking.pickupLocation,
          dropoffLocation: booking.dropoffLocation,
          totalPrice: booking.totalPrice,
          driverFee: booking.driverFee,
          car: booking.car
            ? {
                _id: booking.car._id,
                brand: booking.car.brand,
                model: booking.car.model,
                year: booking.car.year,
                category: booking.car.category,
                images: booking.car.images,
                location: booking.car.location,
              }
            : null,
          customer: booking.user
            ? { _id: booking.user._id, name: booking.user.name, avatar: booking.user.avatar }
            : null,
        }
      : null,
  };
};

const tripView = (trip, { includePickupCode = false } = {}) => {
  if (!trip) return null;
  const raw = trip.toObject ? trip.toObject() : trip;
  const pickupCode = raw.pickupCode;
  delete raw.pickupCode;
  return {
    ...raw,
    ...(includePickupCode ? { pickupCode } : {}),
  };
};

// ---------------------------------------------------------------------------
// Registration & profile
// ---------------------------------------------------------------------------

export const registerDriver = async (req, res, next) => {
  try {
    if (["admin", "owner"].includes(req.user.role)) {
      return fail(res, 403, "Use a customer account to apply as a driver.");
    }
    const existing = await DriverProfile.findOne({ user: req.user._id });
    if (existing) return fail(res, 409, "You already have a driver application.");

    const licenseNumber = String(req.body.licenseNumber || "").trim();
    if (licenseNumber.length < 4) {
      return fail(res, 400, "A valid driving license number is required.");
    }
    const experienceYears = Math.max(0, Math.min(70, Number(req.body.experienceYears) || 0));
    const languages = Array.isArray(req.body.languages)
      ? req.body.languages.map((item) => String(item).trim()).filter(Boolean).slice(0, 8)
      : [];
    const serviceAreas = Array.isArray(req.body.serviceAreas)
      ? req.body.serviceAreas.map((item) => String(item).trim()).filter(Boolean).slice(0, 10)
      : [];
    const licenseExpiry = req.body.licenseExpiry ? new Date(req.body.licenseExpiry) : undefined;
    if (licenseExpiry && Number.isNaN(licenseExpiry.getTime())) {
      return fail(res, 400, "License expiry date is invalid.");
    }

    const profile = await DriverProfile.create({
      user: req.user._id,
      licenseNumber,
      licenseExpiry,
      experienceYears,
      bio: String(req.body.bio || "").trim().slice(0, 1000),
      languages,
      serviceAreas,
    });
    await User.updateOne({ _id: req.user._id }, { $set: { role: "driver" } });

    await createNotification({
      recipient: req.user._id,
      title: "Driver application received",
      message:
        "Upload your driving license and identity documents. An admin will review your application before you can accept rides.",
      type: "driver_approval",
    });
    const admins = await User.find({ role: "admin" }).select("_id");
    await Promise.all(
      admins.map((admin) =>
        createNotification({
          recipient: admin._id,
          title: "New driver application",
          message: `${req.user.name} applied to become a driver. Review the documents in the admin dashboard.`,
          type: "driver_approval",
          relatedEntityType: "user",
          relatedEntityId: req.user._id,
        })
      )
    );
    emitToAdmins("driver:application", { driverId: req.user._id, name: req.user.name });

    return res.status(201).json({
      status: "SUCCESS",
      message: "Driver application submitted. Upload your documents for review.",
      profile,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyDriverProfile = async (req, res, next) => {
  try {
    const profile = await DriverProfile.findOne({ user: req.user._id });
    if (!profile) return fail(res, 404, "No driver profile exists for this account.");
    const user = await User.findById(req.user._id).select("name email phone avatar role isBlocked");
    return res.json({
      status: "SUCCESS",
      profile: { ...profile.toObject(), documents: serializeDriverDocuments(profile.documents) },
      user,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateMyDriverProfile = async (req, res, next) => {
  try {
    const profile = req.driverProfile;
    const allowed = ["licenseNumber", "experienceYears", "bio", "languages", "serviceAreas"];
    for (const field of allowed) {
      if (req.body[field] === undefined) continue;
      if (field === "languages" || field === "serviceAreas") {
        if (!Array.isArray(req.body[field])) return fail(res, 400, `${field} must be a list.`);
        profile[field] = req.body[field].map((item) => String(item).trim()).filter(Boolean).slice(0, 10);
      } else if (field === "experienceYears") {
        profile[field] = Math.max(0, Math.min(70, Number(req.body[field]) || 0));
      } else if (field === "licenseNumber") {
        const value = String(req.body[field]).trim();
        if (value.length < 4) return fail(res, 400, "License number is too short.");
        profile[field] = value;
      } else {
        profile[field] = String(req.body[field]).trim().slice(0, field === "bio" ? 1000 : 120);
      }
    }
    if (req.body.licenseExpiry !== undefined) {
      const date = req.body.licenseExpiry ? new Date(req.body.licenseExpiry) : undefined;
      if (date && Number.isNaN(date.getTime())) return fail(res, 400, "License expiry date is invalid.");
      profile.licenseExpiry = date;
    }
    await profile.save();
    return res.json({ status: "SUCCESS", message: "Driver profile updated.", profile });
  } catch (error) {
    return next(error);
  }
};

export const uploadDriverDocument = async (req, res, next) => {
  try {
    if (!req.file) return fail(res, 400, "Upload an image using the 'document' field.");
    const type = ["license", "cnic", "vehicle_registration", "insurance", "profile_photo", "other"].includes(
      req.body.type
    )
      ? req.body.type
      : "other";
    if (req.driverProfile.documents.length >= 10) {
      return fail(res, 400, "You can upload at most 10 documents.");
    }
    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      "car-rental/driver-documents",
      req.file.mimetype,
      { type: "authenticated", access_mode: "authenticated" }
    );
    req.driverProfile.documents.push({
      type,
      label: String(req.body.label || "").trim().slice(0, 120),
      url: uploaded.url,
      publicId: uploaded.publicId,
      deliveryType: uploaded.publicId ? "authenticated" : "upload",
      status: "pending",
    });
    await req.driverProfile.save();
    return res.status(201).json({
      status: "SUCCESS",
      message: "Document uploaded and awaiting verification.",
      documents: serializeDriverDocuments(req.driverProfile.documents),
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteDriverDocument = async (req, res, next) => {
  try {
    const document = req.driverProfile.documents.id(req.params.documentId);
    if (!document) return fail(res, 404, "Document not found.");
    const publicId = document.publicId;
    req.driverProfile.documents.pull({ _id: document._id });
    await req.driverProfile.save();
    if (publicId) {
      try {
        await deleteCloudinaryImages([{ publicId }]);
      } catch {
        // Cloudinary may be unconfigured in development; the DB record is gone.
      }
    }
    return res.json({ status: "SUCCESS", message: "Document removed." });
  } catch (error) {
    return next(error);
  }
};

export const setAvailability = async (req, res, next) => {
  try {
    const profile = req.driverProfile;
    if (profile.approvalStatus !== "approved") {
      return fail(res, 403, "Your driver account must be approved before going online.");
    }
    const isOnline = Boolean(req.body.isOnline);
    const activeTrip = await Trip.findOne({
      driver: req.user._id,
      status: { $in: ACTIVE_TRIP_STATUSES },
    }).select("_id");
    if (!isOnline && activeTrip) {
      return fail(res, 409, "Finish or cancel your active trip before going offline.");
    }
    profile.isOnline = isOnline;
    profile.availability = isOnline ? (activeTrip ? "busy" : "available") : "offline";
    profile.lastSeenAt = new Date();
    await profile.save();
    emitToAdmins("driver:availability", {
      driverId: req.user._id,
      name: req.user.name,
      availability: profile.availability,
      isOnline: profile.isOnline,
    });
    return res.json({
      status: "SUCCESS",
      message: `You are now ${profile.availability}.`,
      availability: profile.availability,
      isOnline: profile.isOnline,
    });
  } catch (error) {
    return next(error);
  }
};

// ---------------------------------------------------------------------------
// Driver dashboard
// ---------------------------------------------------------------------------

export const getDriverDashboard = async (req, res, next) => {
  try {
    const profile = await DriverProfile.findOne({ user: req.user._id });
    if (!profile) return fail(res, 404, "No driver profile exists for this account.");

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(startOfToday.getFullYear(), startOfToday.getMonth(), 1);

    const [
      activeTrip,
      pendingAssignments,
      todayEarnings,
      monthEarnings,
      unreadNotifications,
      recentReviews,
    ] = await Promise.all([
      Trip.findOne({ driver: req.user._id, status: { $in: ACTIVE_TRIP_STATUSES } })
        .populate("booking", "pickupLocation dropoffLocation startDate endDate totalPrice driverFee paymentStatus")
        .populate("car", "brand model year images category")
        .populate("customer", "name avatar phone")
        .lean(),
      DriverAssignment.countDocuments({ driver: req.user._id, status: "offered" }),
      Trip.aggregate([
        { $match: { driver: req.user._id, status: "completed", completedAt: { $gte: startOfToday } } },
        { $group: { _id: null, total: { $sum: "$driverEarnings" } } },
      ]),
      Trip.aggregate([
        { $match: { driver: req.user._id, status: "completed", completedAt: { $gte: startOfMonth } } },
        { $group: { _id: null, total: { $sum: "$driverEarnings" } } },
      ]),
      Notification.countDocuments({ recipient: req.user._id, isRead: false }),
      DriverReview.find({ driver: req.user._id })
        .populate("customer", "name avatar")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    return res.json({
      status: "SUCCESS",
      dashboard: {
        profile: {
          approvalStatus: profile.approvalStatus,
          availability: profile.availability,
          isOnline: profile.isOnline,
          ratingAverage: profile.ratingAverage,
          ratingCount: profile.ratingCount,
          totalTrips: profile.totalTrips,
          completedTrips: profile.completedTrips,
          cancelledTrips: profile.cancelledTrips,
          totalEarnings: profile.totalEarnings,
          currency: profile.currency,
        },
        activeTrip,
        pendingAssignments,
        todayEarnings: roundMoney(todayEarnings[0]?.total || 0),
        monthEarnings: roundMoney(monthEarnings[0]?.total || 0),
        unreadNotifications,
        recentReviews,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// ---------------------------------------------------------------------------
// Assignments
// ---------------------------------------------------------------------------

export const getMyAssignments = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = { driver: req.user._id };
    if (status && ["offered", "accepted", "rejected", "cancelled", "expired", "completed"].includes(status)) {
      filter.status = status;
    } else {
      filter.status = { $in: ["offered", "accepted"] };
    }
    const assignments = await DriverAssignment.find(filter)
      .populate({
        path: "booking",
        select:
          "startDate endDate pickupLocation dropoffLocation totalPrice driverFee status paymentStatus bookingType car user",
        populate: [
          { path: "car", select: "brand model year category images location" },
          { path: "user", select: "name avatar" },
        ],
      })
      .sort({ createdAt: -1 })
      .limit(50);

    const history = await DriverAssignment.find({ driver: req.user._id, status: { $in: ["completed", "rejected", "cancelled", "expired"] } })
      .populate({ path: "booking", select: "startDate endDate pickupLocation dropoffLocation totalPrice driverFee car", populate: { path: "car", select: "brand model year images" } })
      .sort({ createdAt: -1 })
      .limit(20);

    return res.json({
      status: "SUCCESS",
      assignments: assignments.map(assignmentView),
      history: history.map(assignmentView),
    });
  } catch (error) {
    return next(error);
  }
};

export const acceptAssignment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid assignment ID.");
    const profile = req.driverProfile;
    if (profile.approvalStatus !== "approved") {
      return fail(res, 403, "Only approved drivers can accept assignments.");
    }

    const assignment = await DriverAssignment.findOne({
      _id: req.params.id,
      driver: req.user._id,
    });
    if (!assignment) return fail(res, 404, "Assignment not found.");
    if (assignment.status !== "offered") return fail(res, 409, "This assignment is no longer open.");
    const deadline = assignment.respondBy || new Date(assignment.offeredAt.getTime() + OFFER_TTL_MS);
    if (Date.now() > deadline.getTime()) {
      await DriverAssignment.updateOne(
        { _id: assignment._id, status: "offered" },
        { $set: { status: "expired", respondedAt: new Date() } }
      );
      return fail(res, 410, "This assignment offer has expired.");
    }

    const booking = await Booking.findById(assignment.booking).populate("car");
    if (!booking) return fail(res, 404, "Booking not found.");
    if (booking.bookingType !== "with_driver" || booking.status !== "confirmed") {
      return fail(res, 409, "This booking is not eligible for a driver.");
    }
    if (booking.driver && String(booking.driver) !== String(req.user._id)) {
      return fail(res, 409, "A driver is already assigned to this booking.");
    }

    // Atomic state change: only one accept can win even with concurrent taps.
    const accepted = await DriverAssignment.findOneAndUpdate(
      { _id: assignment._id, driver: req.user._id, status: "offered" },
      { $set: { status: "accepted", respondedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!accepted) return fail(res, 409, "This assignment was already handled.");

    let trip;
    try {
      const pickupCode = String(crypto.randomInt(100000, 1000000));
      trip = await Trip.create({
        booking: booking._id,
        car: booking.car?._id || booking.car,
        owner: booking.owner,
        customer: booking.user,
        driver: req.user._id,
        status: "accepted",
        pickup: {
          address: booking.pickupLocation || "",
          lat: booking.pickupPoint?.lat,
          lng: booking.pickupPoint?.lng,
        },
        destination: {
          address: booking.dropoffLocation || "",
          lat: booking.destinationPoint?.lat,
          lng: booking.destinationPoint?.lng,
        },
        fare: Number(booking.driverFee || 0),
        driverEarnings: roundMoney(Number(booking.driverFee || 0) * DRIVER_SHARE_RATE),
        currency: process.env.STRIPE_CURRENCY?.toUpperCase() || "USD",
        pickupCode,
      });
      await Promise.all([
        Booking.updateOne({ _id: booking._id }, { $set: { driver: req.user._id } }),
        ChatConversation.findOneAndUpdate(
          { booking: booking._id },
          {
            // Reassigning a booking moves the thread to the new driver; the
            // previous driver loses access because every chat check compares
            // booking.driver with conversation.driver.
            $set: { driver: req.user._id, participants: [booking.user, req.user._id] },
            $setOnInsert: { customer: booking.user, lastMessageAt: new Date() },
          },
          { upsert: true, returnDocument: "after" }
        ),
        DriverProfile.updateOne({ user: req.user._id }, { $set: { availability: "busy" } }),
      ]);
    } catch (error) {
      await DriverAssignment.updateOne(
        { _id: accepted._id },
        { $set: { status: "offered", respondedAt: null } }
      );
      if (trip?._id) await Trip.deleteOne({ _id: trip._id }).catch(() => {});
      if (error?.code === 11000) {
        return fail(res, 409, "You already have an active trip. Complete it before accepting another.");
      }
      throw error;
    }

    await createNotification({
      recipient: booking.user,
      title: "Your driver is on the way",
      message: `${req.user.name} accepted your ride. Open your active trip to track the driver and chat.`,
      type: "driver_assignment",
      relatedEntityType: "booking",
      relatedEntityId: booking._id,
    });
    await createNotification({
      recipient: booking.owner,
      title: "Driver assigned",
      message: `${req.user.name} will drive for booking ${String(booking._id).slice(-6).toUpperCase()}.`,
      type: "driver_assignment",
      relatedEntityType: "booking",
      relatedEntityId: booking._id,
    });

    emitToUser(booking.user, "driver:assigned", {
      bookingId: booking._id,
      driver: driverPublicView(req.user, profile, { includePhone: true }),
      trip: tripView(trip),
    });
    emitToBooking(booking._id, "trip:update", { trip: tripView(trip) });

    return res.json({
      status: "SUCCESS",
      message: "Assignment accepted. Head to the pickup location.",
      trip: tripView(trip),
      driver: driverPublicView(req.user, profile, { includePhone: true }),
    });
  } catch (error) {
    return next(error);
  }
};

export const rejectAssignment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid assignment ID.");
    const reason = String(req.body.reason || "").trim().slice(0, 500);
    const rejected = await DriverAssignment.findOneAndUpdate(
      { _id: req.params.id, driver: req.user._id, status: "offered" },
      { $set: { status: "rejected", rejectionReason: reason, respondedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!rejected) return fail(res, 404, "Open assignment not found.");

    if (rejected.assignedBy) {
      await createNotification({
        recipient: rejected.assignedBy,
        title: "Driver declined assignment",
        message: `${req.user.name} declined the assignment${reason ? `: ${reason}` : "."} Reassign it from the dashboard.`,
        type: "driver_decision",
        relatedEntityType: "driver_assignment",
        relatedEntityId: rejected._id,
      });
      emitToUser(rejected.assignedBy, "assignment:rejected", {
        assignmentId: rejected._id,
        bookingId: rejected.booking,
        driverId: req.user._id,
        reason,
      });
    }
    return res.json({ status: "SUCCESS", message: "Assignment declined." });
  } catch (error) {
    return next(error);
  }
};

// ---------------------------------------------------------------------------
// Trips
// ---------------------------------------------------------------------------

const NEXT_TRIP_STATUS = {
  assigned: ["accepted"],
  accepted: ["arriving"],
  arriving: ["in_progress"],
  in_progress: ["completed"],
};

export const updateTripStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid trip ID.");
    const trip = await Trip.findOne({ _id: req.params.id, driver: req.user._id }).select("+pickupCode");
    if (!trip) return fail(res, 404, "Trip not found.");
    const allowed = NEXT_TRIP_STATUS[trip.status] || [];
    if (!allowed.includes(status)) {
      return fail(res, 400, `Cannot move a trip from ${trip.status} to ${status}.`);
    }
    if (status === "in_progress" && !trip.pickupVerifiedAt) {
      return fail(res, 403, "Verify the customer's pickup code before starting the trip.");
    }

    const update = { status };
    if (status === "in_progress") update.startedAt = new Date();
    if (status === "completed") update.completedAt = new Date();

    const updated = await Trip.findOneAndUpdate(
      { _id: trip._id, driver: req.user._id, status: trip.status },
      { $set: update },
      { returnDocument: "after" }
    ).select("-pickupCode");
    if (!updated) return fail(res, 409, "The trip status changed. Refresh and try again.");

    if (status === "completed") {
      const booking = await Booking.findById(updated.booking).select("user owner driverFee");
      await Promise.all([
        Booking.updateOne(
          { _id: updated.booking, bookingType: "with_driver" },
          { $set: { status: "completed" } }
        ),
        DriverProfile.updateOne(
          { user: req.user._id },
          [
            {
              $set: {
                completedTrips: { $add: [{ $ifNull: ["$completedTrips", 0] }, 1] },
                totalTrips: { $add: [{ $ifNull: ["$totalTrips", 0] }, 1] },
                totalEarnings: { $add: [{ $ifNull: ["$totalEarnings", 0] }, updated.driverEarnings] },
                availability: { $cond: ["$isOnline", "available", "offline"] },
                lastSeenAt: new Date(),
              },
            },
          ],
          { updatePipeline: true }
        ),
        DriverAssignment.updateOne(
          { booking: updated.booking, driver: req.user._id, status: "accepted" },
          { $set: { status: "completed" } }
        ),
      ]);
      if (booking?.user) {
        await createNotification({
          recipient: booking.user,
          title: "Trip completed",
          message: "Your ride is complete. Rate your driver and download the receipt from your bookings.",
          type: "trip_update",
          relatedEntityType: "trip",
          relatedEntityId: updated._id,
        });
      }
      emitToBooking(updated.booking, "trip:update", { trip: tripView(updated) });
      emitToBooking(updated.booking, "location:sharing_stopped", {
        bookingId: String(updated.booking),
        reason: "completed",
      });
      emitToAdmins("trip:completed", {
        bookingId: updated.booking,
        driverId: req.user._id,
        earnings: updated.driverEarnings,
      });
    } else {
      if (bookingStatusForTrip(status)) {
        await Booking.updateOne(
          { _id: updated.booking, bookingType: "with_driver" },
          { $set: { status: bookingStatusForTrip(status) } }
        );
      }
      await createNotification({
        recipient: (await Booking.findById(updated.booking).select("user"))?.user,
        title: "Trip update",
        message: `Your driver marked the trip as ${status.replaceAll("_", " ")}.`,
        type: "trip_update",
        relatedEntityType: "trip",
        relatedEntityId: updated._id,
      }).catch(() => {});
      emitToBooking(updated.booking, "trip:update", { trip: tripView(updated) });
    }

    return res.json({
      status: "SUCCESS",
      message: `Trip marked ${status}.`,
      trip: tripView(updated),
    });
  } catch (error) {
    return next(error);
  }
};

const bookingStatusForTrip = (tripStatus) => {
  // Booking status intentionally stays `confirmed` during the ride. Only the
  // final completion changes it, so existing payment/owner flows keep working.
  if (tripStatus === "in_progress") return "confirmed";
  return null;
};

export const verifyPickup = async (req, res, next) => {
  try {
    const code = String(req.body.code || "").trim();
    if (!/^\d{6}$/.test(code)) return fail(res, 400, "Enter the 6-digit pickup code shown to the customer.");
    const trip = await Trip.findOne({ _id: req.params.id, driver: req.user._id }).select("+pickupCode");
    if (!trip) return fail(res, 404, "Trip not found.");
    if (!["accepted", "arriving"].includes(trip.status)) {
      return fail(res, 400, "Pickup verification is only available before the trip starts.");
    }
    const expected = Buffer.from(String(trip.pickupCode || ""));
    const provided = Buffer.from(code);
    const matches =
      expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
    if (!matches) return fail(res, 400, "The pickup code is incorrect.");
    trip.pickupVerifiedAt = new Date();
    await trip.save();
    emitToBooking(trip.booking, "trip:pickup_verified", { bookingId: trip.booking });
    return res.json({ status: "SUCCESS", message: "Pickup verified. You can start the trip." });
  } catch (error) {
    return next(error);
  }
};

export const getDriverTrips = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const filter = { driver: req.user._id, status: { $in: ["completed", "cancelled"] } };
    const [trips, total] = await Promise.all([
      Trip.find(filter)
        .populate("booking", "pickupLocation dropoffLocation startDate endDate totalPrice driverFee")
        .populate("car", "brand model year images")
        .populate("customer", "name avatar")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Trip.countDocuments(filter),
    ]);
    return res.json({
      status: "SUCCESS",
      trips,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};

export const getDriverEarnings = async (req, res, next) => {
  try {
    const now = new Date();
    const firstMonth = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const [monthly, recent, totals] = await Promise.all([
      Trip.aggregate([
        { $match: { driver: req.user._id, status: "completed", completedAt: { $gte: firstMonth } } },
        {
          $group: {
            _id: { year: { $year: "$completedAt" }, month: { $month: "$completedAt" } },
            earnings: { $sum: "$driverEarnings" },
            trips: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
      ]),
      Trip.find({ driver: req.user._id, status: "completed" })
        .populate("booking", "pickupLocation dropoffLocation")
        .populate("customer", "name")
        .sort({ completedAt: -1 })
        .limit(10)
        .lean(),
      Trip.aggregate([
        { $match: { driver: req.user._id, status: "completed" } },
        {
          $group: {
            _id: null,
            total: { $sum: "$driverEarnings" },
            trips: { $sum: 1 },
            avgFare: { $avg: "$driverEarnings" },
          },
        },
      ]),
    ]);
    return res.json({
      status: "SUCCESS",
      earnings: {
        total: roundMoney(totals[0]?.total || 0),
        trips: totals[0]?.trips || 0,
        averagePerTrip: roundMoney(totals[0]?.avgFare || 0),
        shareRate: DRIVER_SHARE_RATE,
        currency: process.env.STRIPE_CURRENCY?.toUpperCase() || "USD",
      },
      monthly: monthly.map((row) => ({
        month: `${row._id.year}-${String(row._id.month).padStart(2, "0")}`,
        earnings: roundMoney(row.earnings),
        trips: row.trips,
      })),
      recent,
    });
  } catch (error) {
    return next(error);
  }
};

export const getDriverReviews = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const [reviews, total, profile] = await Promise.all([
      DriverReview.find({ driver: req.user._id })
        .populate("customer", "name avatar")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      DriverReview.countDocuments({ driver: req.user._id }),
      DriverProfile.findOne({ user: req.user._id }).select("ratingAverage ratingCount"),
    ]);
    return res.json({
      status: "SUCCESS",
      reviews,
      summary: {
        ratingAverage: profile?.ratingAverage || 0,
        ratingCount: profile?.ratingCount || 0,
      },
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};

export const createDriverReview = async (req, res, next) => {
  try {
    const { bookingId, rating, comment = "" } = req.body;
    if (!mongoose.isValidObjectId(bookingId)) return fail(res, 400, "Invalid booking ID.");
    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return fail(res, 400, "Rating must be a whole number from 1 to 5.");
    }
    const booking = await Booking.findOne({ _id: bookingId, user: req.user._id });
    if (!booking) return fail(res, 404, "Booking not found.");
    if (booking.bookingType !== "with_driver") return fail(res, 400, "This booking did not include a driver.");
    const trip = await Trip.findOne({ booking: booking._id, status: "completed" });
    if (!trip) return fail(res, 400, "You can rate the driver after the trip is completed.");
    const existing = await DriverReview.findOne({ booking: booking._id });
    if (existing) return fail(res, 409, "You already rated the driver for this booking.");

    const review = await DriverReview.create({
      driver: trip.driver,
      customer: req.user._id,
      booking: booking._id,
      trip: trip._id,
      rating: numericRating,
      comment: String(comment).trim().slice(0, 1000),
    });
    const stats = await DriverReview.aggregate([
      { $match: { driver: trip.driver } },
      { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    await DriverProfile.updateOne(
      { user: trip.driver },
      {
        $set: {
          ratingAverage: Math.round((stats[0]?.average || 0) * 10) / 10,
          ratingCount: stats[0]?.count || 0,
        },
      }
    );
    await createNotification({
      recipient: trip.driver,
      title: "New rating received",
      message: `A customer rated you ${numericRating}/5${comment ? `: "${String(comment).slice(0, 120)}"` : "."}`,
      type: "driver_decision",
      relatedEntityType: "review",
      relatedEntityId: review._id,
    });
    emitToUser(trip.driver, "driver:review", { rating: numericRating });
    return res.status(201).json({ status: "SUCCESS", message: "Thanks for rating your driver.", review });
  } catch (error) {
    return next(error);
  }
};

export const getBookingDriver = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) return fail(res, 400, "Invalid booking ID.");
    const booking = await Booking.findById(req.params.bookingId).select(
      "user owner driver bookingType"
    );
    if (!booking) return fail(res, 404, "Booking not found.");
    const isCustomer = String(booking.user) === String(req.user._id);
    const isOwner = String(booking.owner) === String(req.user._id);
    if (!isCustomer && !isOwner && req.user.role !== "admin") {
      return fail(res, 403, "You cannot view this booking's driver.");
    }
    let driverId = booking.driver;
    if (!driverId) {
      const assignment = await DriverAssignment.findOne({
        booking: booking._id,
        status: "accepted",
      }).select("driver");
      driverId = assignment?.driver;
    }
    if (!driverId) return fail(res, 404, "No driver is assigned yet.");
    const [driverUser, profile] = await Promise.all([
      User.findById(driverId).select("name avatar phone"),
      DriverProfile.findOne({ user: driverId }).select(
        "ratingAverage ratingCount completedTrips experienceYears bio languages"
      ),
    ]);
    if (!driverUser) return fail(res, 404, "Driver account not found.");
    return res.json({
      status: "SUCCESS",
      driver: driverPublicView(driverUser, profile, { includePhone: isCustomer }),
    });
  } catch (error) {
    return next(error);
  }
};
