import mongoose from "mongoose";

import User from "../models/User.js";
import DriverProfile from "../models/DriverProfile.js";
import DriverAssignment from "../models/DriverAssignment.js";
import DriverReview from "../models/DriverReview.js";
import Trip from "../models/Trip.js";
import Booking from "../models/Booking.js";
import { createNotification } from "../utils/notify.js";
import { emitToUser } from "../realtime/socket.js";
import { serializeDriverDocuments } from "../middleware/uploadMiddleware.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });
const ACTIVE_TRIP_STATUSES = ["assigned", "accepted", "arriving", "in_progress"];

const pagination = (query) => ({
  page: Math.max(1, Number.parseInt(query.page, 10) || 1),
  limit: Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20)),
});

export const listDrivers = async (req, res, next) => {
  try {
    const { page, limit } = pagination(req.query);
    const match = {};
    if (["pending", "approved", "rejected", "suspended"].includes(req.query.status)) {
      match.approvalStatus = req.query.status;
    }
    if (["available", "busy", "offline"].includes(req.query.availability)) {
      match.availability = req.query.availability;
    }
    if (req.query.online === "true") match.isOnline = true;
    if (req.query.online === "false") match.isOnline = false;
    if (req.query.search) {
      const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      match.$or = [
        { "user.name": { $regex: escaped, $options: "i" } },
        { "user.email": { $regex: escaped, $options: "i" } },
        { licenseNumber: { $regex: escaped, $options: "i" } },
      ];
    }

    const pipeline = [
      { $lookup: { from: User.collection.name, localField: "user", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      { $match: match },
      {
        $project: {
          licenseNumber: 1,
          experienceYears: 1,
          approvalStatus: 1,
          rejectionReason: 1,
          isOnline: 1,
          availability: 1,
          currentLocation: 1,
          lastSeenAt: 1,
          ratingAverage: 1,
          ratingCount: 1,
          totalTrips: 1,
          completedTrips: 1,
          totalEarnings: 1,
          documents: 1,
          createdAt: 1,
          "user._id": 1,
          "user.name": 1,
          "user.email": 1,
          "user.phone": 1,
          "user.avatar": 1,
          "user.isBlocked": 1,
        },
      },
      { $sort: { createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
    ];
    const [drivers, total] = await Promise.all([
      DriverProfile.aggregate(pipeline),
      DriverProfile.aggregate([
        { $lookup: { from: User.collection.name, localField: "user", foreignField: "_id", as: "user" } },
        { $unwind: "$user" },
        { $match: match },
        { $count: "total" },
      ]).then((rows) => rows[0]?.total || 0),
    ]);

    // Live trip counts per page driver, in one query.
    const driverIds = drivers.map((driver) => driver.user._id);
    const activeTrips = await Trip.aggregate([
      { $match: { driver: { $in: driverIds }, status: { $in: ACTIVE_TRIP_STATUSES } } },
      { $group: { _id: "$driver", count: { $sum: 1 } } },
    ]);
    const activeByDriver = new Map(activeTrips.map((row) => [String(row._id), row.count]));
    const enriched = drivers.map((driver) => ({
      ...driver,
      documents: serializeDriverDocuments(driver.documents),
      activeTrips: activeByDriver.get(String(driver.user._id)) || 0,
    }));

    return res.json({
      status: "SUCCESS",
      drivers: enriched,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};

export const getDriverDetails = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.driverId)) return fail(res, 400, "Invalid driver ID.");
    const profile = await DriverProfile.findOne({ user: req.params.driverId }).populate(
      "user",
      "name email phone avatar isBlocked createdAt"
    );
    if (!profile) return fail(res, 404, "Driver not found.");
    const [trips, assignments, reviews] = await Promise.all([
      Trip.find({ driver: req.params.driverId })
        .populate("car", "brand model year images")
        .populate("customer", "name avatar")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      DriverAssignment.find({ driver: req.params.driverId })
        .populate("booking", "startDate endDate pickupLocation dropoffLocation totalPrice driverFee status")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      DriverReview.find({ driver: req.params.driverId })
        .populate("customer", "name avatar")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);
    return res.json({
      status: "SUCCESS",
      profile: { ...profile.toObject(), documents: serializeDriverDocuments(profile.documents) },
      trips,
      assignments,
      reviews,
    });
  } catch (error) {
    return next(error);
  }
};

const decideDriver = (approve) => async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.driverId)) return fail(res, 400, "Invalid driver ID.");
    const profile = await DriverProfile.findOne({ user: req.params.driverId });
    if (!profile) return fail(res, 404, "Driver not found.");
    profile.approvalStatus = approve ? "approved" : "rejected";
    profile.rejectionReason = approve ? "" : String(req.body.reason || "").trim().slice(0, 500);
    profile.reviewedBy = req.user._id;
    profile.reviewedAt = new Date();
    if (!approve) {
      profile.isOnline = false;
      profile.availability = "offline";
    }
    await profile.save();
    await createNotification({
      recipient: profile.user,
      title: approve ? "Driver application approved" : "Driver application rejected",
      message: approve
        ? "You can now go online and accept ride assignments."
        : `Your driver application was rejected${profile.rejectionReason ? `: ${profile.rejectionReason}` : ". Update your documents and contact support."}`,
      type: "driver_approval",
      relatedEntityType: "user",
      relatedEntityId: profile.user,
    });
    emitToUser(profile.user, "driver:approval", { approvalStatus: profile.approvalStatus });
    return res.json({
      status: "SUCCESS",
      message: `Driver ${approve ? "approved" : "rejected"}.`,
      profile: {
        _id: profile._id,
        user: profile.user,
        approvalStatus: profile.approvalStatus,
        rejectionReason: profile.rejectionReason,
      },
    });
  } catch (error) {
    return next(error);
  }
};
export const approveDriver = decideDriver(true);
export const rejectDriver = decideDriver(false);

const setDriverStatus = (status) => async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.driverId)) return fail(res, 400, "Invalid driver ID.");
    const profile = await DriverProfile.findOne({ user: req.params.driverId });
    if (!profile) return fail(res, 404, "Driver not found.");
    if (status === "suspended") {
      const activeTrip = await Trip.findOne({
        driver: profile.user,
        status: { $in: ACTIVE_TRIP_STATUSES },
      }).select("_id");
      if (activeTrip) {
        return fail(res, 409, "Cancel or complete the driver's active trip before suspending them.");
      }
      profile.isOnline = false;
      profile.availability = "offline";
    }
    profile.approvalStatus = status;
    profile.reviewedBy = req.user._id;
    profile.reviewedAt = new Date();
    await profile.save();
    await createNotification({
      recipient: profile.user,
      title: status === "suspended" ? "Driver account suspended" : "Driver account reactivated",
      message:
        status === "suspended"
          ? "Your driver account has been suspended. You cannot accept rides until an admin reactivates it."
          : "Your driver account is active again. You can go online and accept rides.",
      type: "driver_approval",
      relatedEntityType: "user",
      relatedEntityId: profile.user,
    });
    emitToUser(profile.user, "driver:approval", { approvalStatus: status });
    return res.json({ status: "SUCCESS", message: `Driver ${status}.`, approvalStatus: status });
  } catch (error) {
    return next(error);
  }
};
export const suspendDriver = setDriverStatus("suspended");
export const reactivateDriver = setDriverStatus("approved");

export const getDriverAnalytics = async (req, res, next) => {
  try {
    const [statusRows, availabilityRows, tripRows, earningRows, topDriverRows, ratingRows] =
      await Promise.all([
        DriverProfile.aggregate([{ $group: { _id: "$approvalStatus", count: { $sum: 1 } } }]),
        DriverProfile.aggregate([
          { $match: { approvalStatus: "approved" } },
          { $group: { _id: "$availability", count: { $sum: 1 } } },
        ]),
        Trip.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        Trip.aggregate([
          { $match: { status: "completed" } },
          { $group: { _id: null, total: { $sum: "$driverEarnings" }, trips: { $sum: 1 } } },
        ]),
        Trip.aggregate([
          { $match: { status: "completed" } },
          {
            $group: {
              _id: "$driver",
              trips: { $sum: 1 },
              earnings: { $sum: "$driverEarnings" },
            },
          },
          { $sort: { trips: -1, earnings: -1 } },
          { $limit: 5 },
          { $lookup: { from: User.collection.name, localField: "_id", foreignField: "_id", as: "user" } },
          { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
        ]),
        DriverProfile.aggregate([
          { $match: { ratingCount: { $gt: 0 } } },
          { $group: { _id: null, average: { $avg: "$ratingAverage" }, rated: { $sum: 1 } } },
        ]),
      ]);

    const statusMap = Object.fromEntries(statusRows.map((row) => [row._id, row.count]));
    const availabilityMap = Object.fromEntries(availabilityRows.map((row) => [row._id, row.count]));
    const tripMap = Object.fromEntries(tripRows.map((row) => [row._id, row.count]));

    return res.json({
      status: "SUCCESS",
      analytics: {
        totalDrivers: statusRows.reduce((sum, row) => sum + row.count, 0),
        pendingDrivers: statusMap.pending || 0,
        approvedDrivers: statusMap.approved || 0,
        rejectedDrivers: statusMap.rejected || 0,
        suspendedDrivers: statusMap.suspended || 0,
        availableDrivers: availabilityMap.available || 0,
        busyDrivers: availabilityMap.busy || 0,
        offlineDrivers: availabilityMap.offline || 0,
        activeTrips:
          (tripMap.assigned || 0) +
          (tripMap.accepted || 0) +
          (tripMap.arriving || 0) +
          (tripMap.in_progress || 0),
        completedTrips: tripMap.completed || 0,
        cancelledTrips: tripMap.cancelled || 0,
        driverEarnings: Math.round((earningRows[0]?.total || 0) * 100) / 100,
        completedRides: earningRows[0]?.trips || 0,
        averageRating: Math.round((ratingRows[0]?.average || 0) * 10) / 10,
        ratedDrivers: ratingRows[0]?.rated || 0,
        topDrivers: topDriverRows.map((row) => ({
          driverId: row._id,
          name: row.user?.name || "Driver",
          avatar: row.user?.avatar || "",
          trips: row.trips,
          earnings: Math.round(row.earnings * 100) / 100,
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getLiveTrips = async (req, res, next) => {
  try {
    const filter = { status: { $in: ACTIVE_TRIP_STATUSES } };
    if (["assigned", "accepted", "arriving", "in_progress"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const trips = await Trip.find(filter)
      .populate("booking", "pickupLocation dropoffLocation startDate endDate totalPrice driverFee status paymentStatus")
      .populate("car", "brand model year images location category")
      .populate("customer", "name avatar phone")
      .populate("driver", "name avatar phone")
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();
    return res.json({ status: "SUCCESS", trips });
  } catch (error) {
    return next(error);
  }
};

export const getAssignableDrivers = async (req, res, next) => {
  try {
    const filter = {
      approvalStatus: "approved",
      isOnline: true,
      availability: "available",
    };
    if (req.query.serviceArea) {
      // Escape regex metacharacters: client input must never become a pattern
      // (regex injection / ReDoS).
      const escaped = String(req.query.serviceArea)
        .slice(0, 60)
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.serviceAreas = { $regex: escaped, $options: "i" };
    }
    const profiles = await DriverProfile.find(filter)
      .populate("user", "name avatar phone isBlocked")
      .sort({ ratingAverage: -1, completedTrips: -1 })
      .limit(100)
      .lean();
    const isAdmin = req.user?.role === "admin";
    const drivers = profiles
      .filter((profile) => profile.user && !profile.user.isBlocked)
      .map((profile) => ({
        _id: profile.user._id,
        name: profile.user.name,
        avatar: profile.user.avatar,
        // Owners assign a driver but do not need every candidate's phone or
        // live location; that data is admin-only and shared after assignment.
        ...(isAdmin ? { phone: profile.user.phone, currentLocation: profile.currentLocation } : {}),
        ratingAverage: profile.ratingAverage,
        ratingCount: profile.ratingCount,
        completedTrips: profile.completedTrips,
        experienceYears: profile.experienceYears,
        availability: profile.availability,
      }));
    return res.json({ status: "SUCCESS", drivers });
  } catch (error) {
    return next(error);
  }
};

export const getDriverPerformance = async (req, res, next) => {
  try {
    const rows = await Trip.aggregate([
      {
        $group: {
          _id: "$driver",
          totalTrips: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
          earnings: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, "$driverEarnings", 0] } },
        },
      },
      { $match: { totalTrips: { $gt: 0 } } },
      { $lookup: { from: DriverProfile.collection.name, localField: "_id", foreignField: "user", as: "profile" } },
      { $unwind: { path: "$profile", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: User.collection.name, localField: "_id", foreignField: "_id", as: "user" } },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
      { $sort: { completed: -1, earnings: -1 } },
      { $limit: 50 },
    ]);
    return res.json({
      status: "SUCCESS",
      performance: rows.map((row) => ({
        driverId: row._id,
        name: row.user?.name || "Driver",
        avatar: row.user?.avatar || "",
        totalTrips: row.totalTrips,
        completed: row.completed,
        cancelled: row.cancelled,
        earnings: Math.round(row.earnings * 100) / 100,
        ratingAverage: row.profile?.ratingAverage || 0,
        ratingCount: row.profile?.ratingCount || 0,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

export const getDriverBookings = async (req, res, next) => {
  try {
    const { page, limit } = pagination(req.query);
    const filter = { bookingType: "with_driver" };
    if (["pending", "confirmed", "completed", "cancelled"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate("car", "brand model year images location")
        .populate("user", "name avatar phone")
        .populate("owner", "name avatar phone")
        .populate("driver", "name avatar phone")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Booking.countDocuments(filter),
    ]);
    const bookingIds = bookings.map((booking) => booking._id);
    const assignments = await DriverAssignment.find({
      booking: { $in: bookingIds },
      status: { $in: ["offered", "accepted"] },
    })
      .populate("driver", "name avatar")
      .lean();
    const assignmentByBooking = new Map(assignments.map((item) => [String(item.booking), item]));
    const enriched = bookings.map((booking) => ({
      ...booking,
      activeAssignment: assignmentByBooking.get(String(booking._id)) || null,
    }));
    return res.json({
      status: "SUCCESS",
      bookings: enriched,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};
