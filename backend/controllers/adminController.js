import mongoose from "mongoose";
import User from "../models/User.js";
import Car from "../models/Car.js";
import Booking from "../models/Booking.js";
import Payment from "../models/Payment.js";
import Notification from "../models/Notification.js";
import Review from "../models/Review.js";
import DriverProfile from "../models/DriverProfile.js";
import Setting, { getSiteSettings } from "../models/Setting.js";
import { getIO, disconnectUser } from "../realtime/socket.js";
import { getRealtimeStats } from "../realtime/socket.js";
import { recentSecurityEvents, recordSecurityEvent } from "../utils/securityLog.js";
import {
  REPO_ROOT,
  databaseStatus,
  lanAddresses,
  memoryUsage,
  recentErrors,
  tunnelStatus,
  uptimeSeconds,
} from "../utils/runtimeStatus.js";
import fs from "node:fs";
import path from "node:path";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });
const pagination = (query) => ({
  page: Math.max(1, Number.parseInt(query.page, 10) || 1),
  limit: Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20)),
});

export const getDashboardStats = async (req, res, next) => {
  try {
    const [totalUsers, totalOwners, totalDrivers, totalCars, totalBookings, bookingStatusRows, revenueRows, topCarRows, pendingOwners, pendingDrivers, pendingCars, recentBookings, recentUsers] = await Promise.all([
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "owner" }),
      User.countDocuments({ role: "driver" }),
      Car.countDocuments(),
      Booking.countDocuments(),
      Booking.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Payment.aggregate([{ $match: { status: "succeeded" } }, { $group: { _id: null, revenue: { $sum: "$amount" }, currency: { $first: "$currency" }, paymentCount: { $sum: 1 } } }]),
      Booking.aggregate([
        { $match: { status: { $ne: "cancelled" } } },
        { $group: { _id: "$car", bookings: { $sum: 1 }, revenue: { $sum: "$totalPrice" } } },
        { $sort: { bookings: -1, revenue: -1 } },
        { $limit: 5 },
        { $lookup: { from: Car.collection.name, localField: "_id", foreignField: "_id", as: "car" } },
        { $unwind: { path: "$car", preserveNullAndEmptyArrays: true } },
      ]),
      User.countDocuments({ role: "owner", ownerApprovalStatus: "pending" }),
      DriverProfile.countDocuments({ approvalStatus: "pending" }),
      Car.countDocuments({ status: "pending" }),
      Booking.find()
        .populate("car", "brand model images")
        .populate("user", "name email")
        .sort({ createdAt: -1 })
        .limit(5)
        .select("car user totalPrice status paymentStatus createdAt startDate endDate")
        .lean(),
      User.find()
        .select("name email role ownerApprovalStatus createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);
    const byStatus = Object.fromEntries(bookingStatusRows.map((row) => [row._id, row.count]));
    return res.json({
      status: "SUCCESS",
      stats: {
        totalUsers,
        totalOwners,
        totalDrivers,
        totalCars,
        totalBookings,
        bookingsByStatus: {
          pending: byStatus.pending || 0,
          confirmed: byStatus.confirmed || 0,
          completed: byStatus.completed || 0,
          cancelled: byStatus.cancelled || 0,
        },
        revenue: revenueRows[0]?.revenue || 0,
        revenueCurrency: revenueRows[0]?.currency || process.env.STRIPE_CURRENCY?.toUpperCase() || "USD",
        successfulPayments: revenueRows[0]?.paymentCount || 0,
        pendingApplications: {
          owners: pendingOwners,
          drivers: pendingDrivers,
          cars: pendingCars,
          total: pendingOwners + pendingDrivers + pendingCars,
        },
        recentBookings,
        recentUsers,
        topCars: topCarRows.map((row) => ({
          carId: row._id,
          bookings: row.bookings,
          revenue: row.revenue,
          brand: row.car?.brand || "Removed car",
          model: row.car?.model || "",
          images: row.car?.images || [],
        })),
      },
    });
  } catch (error) { next(error); }
};

export const getAllUsers = async (req, res, next) => {
  try {
    const { page, limit } = pagination(req.query);
    const filter = {};
    if (["user", "owner", "admin"].includes(req.query.role)) filter.role = req.query.role;
    if (req.query.search) {
      const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [{ name: { $regex: escaped, $options: "i" } }, { email: { $regex: escaped, $options: "i" } }, { phone: { $regex: escaped, $options: "i" } }];
    }
    if (["true", "false"].includes(req.query.blocked)) filter.isBlocked = req.query.blocked === "true";
    const [users, total] = await Promise.all([
      User.find(filter).select("-password").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      User.countDocuments(filter),
    ]);
    return res.json({ status: "SUCCESS", users, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

const setBlocked = (blocked) => async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) return fail(res, 400, "Invalid user ID.");
    const user = await User.findById(req.params.userId);
    if (!user) return fail(res, 404, "User not found.");
    if (String(user._id) === String(req.user._id)) return fail(res, 400, "You cannot block your own admin account.");
    if (user.role === "admin") return fail(res, 403, "Admin accounts cannot be blocked through this endpoint.");
    user.isBlocked = blocked;
    if (blocked) {
      // Revoke existing JWTs and drop live sockets immediately.
      user.tokenVersion = Number(user.tokenVersion || 0) + 1;
    }
    await user.save();
    if (blocked) disconnectUser(user._id);
    recordSecurityEvent(blocked ? "ADMIN_BLOCKED_USER" : "ADMIN_UNBLOCKED_USER", req, { role: user.role });
    return res.json({ status: "SUCCESS", message: `User ${blocked ? "blocked" : "unblocked"} successfully.`, user: { _id: user._id, name: user.name, email: user.email, role: user.role, isBlocked: user.isBlocked } });
  } catch (error) { next(error); }
};
export const blockUser = setBlocked(true);
export const unblockUser = setBlocked(false);

export const getSecurityEvents = async (req, res, next) => {
  try {
    return res.json({ status: "SUCCESS", events: recentSecurityEvents(req.query.limit) });
  } catch (error) {
    return next(error);
  }
};

export const getAllOwners = async (req, res, next) => {
  try {
    const { page, limit } = pagination(req.query);
    const filter = { role: "owner" };
    if (["pending", "approved", "rejected"].includes(req.query.approvalStatus)) filter.ownerApprovalStatus = req.query.approvalStatus;
    const [owners, total] = await Promise.all([
      User.aggregate([
        { $match: { role: "owner", ...(filter.ownerApprovalStatus ? { ownerApprovalStatus: filter.ownerApprovalStatus } : {}) } },
        { $lookup: { from: Car.collection.name, localField: "_id", foreignField: "owner", as: "cars" } },
        { $addFields: { carCount: { $size: "$cars" } } },
        { $project: { password: 0, cars: 0 } },
        { $sort: { createdAt: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit },
      ]),
      User.countDocuments(filter),
    ]);
    return res.json({ status: "SUCCESS", owners, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

const decideOwner = (approved) => async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.ownerId)) return fail(res, 400, "Invalid owner ID.");
    const owner = await User.findOne({ _id: req.params.ownerId, role: "owner" });
    if (!owner) return fail(res, 404, "Owner account not found.");
    owner.ownerApproved = approved;
    owner.ownerApprovalStatus = approved ? "approved" : "rejected";
    await owner.save();
    await Notification.create({ recipient: owner._id, title: approved ? "Owner application approved" : "Owner application rejected", message: approved ? "Your owner application has been approved. You can now manage car listings." : "Your owner application was rejected. Please contact support if you need more information.", type: "owner_approval", relatedEntityType: "user", relatedEntityId: owner._id });
    return res.json({ status: "SUCCESS", message: `Owner application ${approved ? "approved" : "rejected"}.`, owner: { _id: owner._id, name: owner.name, email: owner.email, ownerApproved: owner.ownerApproved, ownerApprovalStatus: owner.ownerApprovalStatus } });
  } catch (error) { next(error); }
};
export const approveOwner = decideOwner(true);
export const rejectOwner = decideOwner(false);


export const getAllCarsAdmin = async (req, res, next) => {
  try {
    const { page, limit } = pagination(req.query);
    const filter = {};
    if (["pending", "approved", "rejected"].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.search) {
      const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [{ brand: { $regex: escaped, $options: "i" } }, { model: { $regex: escaped, $options: "i" } }, { location: { $regex: escaped, $options: "i" } }];
    }
    const [cars, total] = await Promise.all([
      Car.find(filter).populate("owner", "name email ownerApproved ownerApprovalStatus").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Car.countDocuments(filter),
    ]);
    return res.json({ status: "SUCCESS", cars, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const getRevenueChart = async (req, res, next) => {
  try {
    const now = new Date();
    const firstMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
    const rows = await Payment.aggregate([
      { $match: { status: "succeeded", createdAt: { $gte: firstMonth, $lte: now } } },
      { $group: { _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } }, revenue: { $sum: "$amount" }, payments: { $sum: 1 }, currency: { $first: "$currency" } } },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);
    const bookingRows = await Booking.aggregate([
      { $match: { createdAt: { $gte: firstMonth, $lte: now } } },
      { $group: { _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } }, bookings: { $sum: 1 } } },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);
    const bookingByMonth = new Map(bookingRows.map((row) => [`${row._id.year}-${String(row._id.month).padStart(2, "0")}`, row.bookings]));
    const byMonth = new Map(rows.map((row) => [`${row._id.year}-${String(row._id.month).padStart(2, "0")}`, row]));
    const months = [];
    for (let offset = 0; offset < 6; offset += 1) {
      const date = new Date(Date.UTC(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + offset, 1));
      const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
      const row = byMonth.get(key);
      months.push({ month: key, revenue: row?.revenue || 0, payments: row?.payments || 0, bookings: bookingByMonth.get(key) || 0, currency: row?.currency || process.env.STRIPE_CURRENCY?.toUpperCase() || "USD" });
    }
    return res.json({ status: "SUCCESS", currency: process.env.STRIPE_CURRENCY?.toUpperCase() || rows[0]?.currency || "USD", months });
  } catch (error) { next(error); }
};

// GET /api/admin/reports?startDate=&endDate=&type=revenue|bookings|users|cars
// Aggregates the selected metric into month buckets inside the chosen range so
// the admin can generate a report for any period, not just the last six months.
export const getAdminReport = async (req, res, next) => {
  try {
    const type = ["revenue", "bookings", "users", "cars"].includes(req.query.type)
      ? req.query.type
      : "revenue";

    const parseDate = (value, fallback) => {
      if (!value) return fallback;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? fallback : date;
    };
    const now = new Date();
    const defaultStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
    const start = parseDate(req.query.startDate, defaultStart);
    const end = parseDate(req.query.endDate, now);
    end.setUTCHours(23, 59, 59, 999);
    if (start.getTime() > end.getTime()) {
      return fail(res, 400, "The start date must be before the end date.");
    }

    const buckets = [];
    const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    while (cursor.getTime() <= end.getTime() && buckets.length < 60) {
      buckets.push({
        key: `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`,
        label: cursor.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
      });
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }

    const valueByMonth = new Map();
    const secondaryByMonth = new Map();
    let currency = process.env.STRIPE_CURRENCY?.toUpperCase() || "USD";

    const collect = (rows, valueField, secondaryField) => {
      for (const row of rows) {
        const key = `${row._id.y}-${String(row._id.m).padStart(2, "0")}`;
        valueByMonth.set(key, Number(row[valueField] || 0));
        secondaryByMonth.set(key, Number(row[secondaryField] || 0));
      }
    };

    if (type === "revenue") {
      const rows = await Payment.aggregate([
        { $match: { status: "succeeded", createdAt: { $gte: start, $lte: end } } },
        { $group: {
          _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } },
          amount: { $sum: "$amount" },
          count: { $sum: 1 },
          currency: { $first: "$currency" },
        } },
      ]);
      collect(rows, "amount", "count");
      currency = rows.find((row) => row.currency)?.currency || currency;
    } else if (type === "bookings") {
      const rows = await Booking.aggregate([
        { $match: { createdAt: { $gte: start, $lte: end }, status: { $ne: "cancelled" } } },
        { $group: {
          _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } },
          amount: { $sum: "$totalPrice" },
          count: { $sum: 1 },
        } },
      ]);
      collect(rows, "count", "amount");
    } else {
      const Model = type === "users" ? User : Car;
      const rows = await Model.aggregate([
        { $match: { createdAt: { $gte: start, $lte: end } } },
        { $group: { _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } }, count: { $sum: 1 } } },
      ]);
      collect(rows, "count", "count");
    }

    const points = buckets.map((bucket) => ({
      key: bucket.key,
      label: bucket.label,
      value: valueByMonth.get(bucket.key) || 0,
      secondary: secondaryByMonth.get(bucket.key) || 0,
    }));

    return res.json({
      status: "SUCCESS",
      report: {
        type,
        startDate: start,
        endDate: end,
        currency,
        points,
        total: points.reduce((sum, point) => sum + point.value, 0),
        secondaryTotal: points.reduce((sum, point) => sum + point.secondary, 0),
      },
    });
  } catch (error) { next(error); }
};

/* ------------------------------------------------------------------ */
/* Bookings                                                            */
/* ------------------------------------------------------------------ */

export const getAllBookingsAdmin = async (req, res, next) => {
  try {
    const { page, limit } = pagination(req.query);
    const filter = {};
    if (["pending", "confirmed", "cancelled", "completed"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.search) {
      const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const matchingUsers = await User.find({
        $or: [
          { name: { $regex: escaped, $options: "i" } },
          { email: { $regex: escaped, $options: "i" } },
        ],
      }).distinct("_id");
      const matchingCars = await Car.find({
        $or: [
          { brand: { $regex: escaped, $options: "i" } },
          { model: { $regex: escaped, $options: "i" } },
        ],
      }).distinct("_id");
      filter.$or = [
        { user: { $in: matchingUsers } },
        { car: { $in: matchingCars } },
        ...(mongoose.isValidObjectId(req.query.search) ? [{ _id: req.query.search }] : []),
      ];
    }
    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate("car")
        .populate("user", "name email")
        .populate("owner", "name email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Booking.countDocuments(filter),
    ]);
    return res.json({ status: "SUCCESS", bookings, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const updateBookingStatusAdmin = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid booking ID.");
    const { status } = req.body;
    if (!["confirmed", "cancelled", "completed"].includes(status)) {
      return fail(res, 400, "status must be confirmed, cancelled, or completed.");
    }
    const booking = await Booking.findById(req.params.id);
    if (!booking) return fail(res, 404, "Booking not found.");

    // Admins can approve any pending booking, cancel active bookings, or close
    // a confirmed booking after its rental period has ended.
    if (status === "confirmed" && booking.status !== "pending") {
      return fail(res, 400, "Only pending bookings can be approved.");
    }
    if (status === "cancelled" && !["pending", "confirmed"].includes(booking.status)) {
      return fail(res, 400, "Only pending or confirmed bookings can be cancelled.");
    }
    if (status === "completed") {
      if (booking.status !== "confirmed") return fail(res, 400, "Only confirmed bookings can be completed.");
      if (new Date() < new Date(booking.endDate)) return fail(res, 400, "A booking can only be completed after its end date.");
    }

    booking.status = status;
    await booking.save();

    if (booking.user) {
      await Notification.create({
        recipient: booking.user,
        title: `Booking ${status}`,
        message: `An administrator marked your booking ${String(booking._id).slice(-8)} as ${status}.`,
        type: "booking_update",
        relatedEntityType: "booking",
        relatedEntityId: booking._id,
      }).catch(() => {});
    }

    const populated = await Booking.findById(booking._id)
      .populate("car")
      .populate("user", "name email")
      .populate("owner", "name email");
    return res.json({ status: "SUCCESS", message: `Booking ${status}.`, booking: populated });
  } catch (error) { next(error); }
};

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */

export const bulkBlockUsers = async (req, res, next) => {
  try {
    const { userIds, blocked = true } = req.body || {};
    if (!Array.isArray(userIds) || !userIds.length) return fail(res, 400, "userIds must be a non-empty array.");
    const validIds = userIds.filter((id) => mongoose.isValidObjectId(id));
    if (!validIds.length) return fail(res, 400, "No valid user IDs were supplied.");

    // Admins and the current account are never blocked in bulk.
    const result = await User.updateMany(
      { _id: { $in: validIds, $ne: req.user._id }, role: { $ne: "admin" } },
      { $set: { isBlocked: Boolean(blocked) } }
    );
    return res.json({
      status: "SUCCESS",
      message: `${result.modifiedCount} account${result.modifiedCount === 1 ? "" : "s"} ${blocked ? "blocked" : "unblocked"}.`,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) { next(error); }
};

/* ------------------------------------------------------------------ */
/* Reviews                                                             */
/* ------------------------------------------------------------------ */

export const getAdminReviews = async (req, res, next) => {
  try {
    const { page, limit } = pagination(req.query);
    const filter = {};
    if (["pending", "visible", "hidden", "flagged"].includes(req.query.moderationStatus)) {
      filter.moderationStatus = req.query.moderationStatus;
    }
    if (req.query.rating) {
      const rating = Number(req.query.rating);
      if (Number.isInteger(rating) && rating >= 1 && rating <= 5) filter.rating = rating;
    }
    if (req.query.search) {
      const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const matchingUsers = await User.find({
        $or: [
          { name: { $regex: escaped, $options: "i" } },
          { email: { $regex: escaped, $options: "i" } },
        ],
      }).distinct("_id");
      const matchingCars = await Car.find({
        $or: [
          { brand: { $regex: escaped, $options: "i" } },
          { model: { $regex: escaped, $options: "i" } },
        ],
      }).distinct("_id");
      filter.$or = [
        { comment: { $regex: escaped, $options: "i" } },
        { user: { $in: matchingUsers } },
        { car: { $in: matchingCars } },
      ];
    }
    const [reviews, total] = await Promise.all([
      Review.find(filter)
        .populate("user", "name email avatar")
        .populate("car", "brand model images")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Review.countDocuments(filter),
    ]);
    return res.json({ status: "SUCCESS", reviews, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const approveReview = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid review ID.");
    const review = await Review.findById(req.params.id);
    if (!review) return fail(res, 404, "Review not found.");
    review.moderationStatus = "visible";
    review.moderatedBy = req.user._id;
    review.moderatedAt = new Date();
    await review.save();
    return res.json({ status: "SUCCESS", message: "Review approved and published.", review });
  } catch (error) { next(error); }
};

export const deleteReviewAdmin = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid review ID.");
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) return fail(res, 404, "Review not found.");
    return res.json({ status: "SUCCESS", message: "Review deleted." });
  } catch (error) { next(error); }
};

/* ------------------------------------------------------------------ */
/* Cars (admin-managed)                                                */
/* ------------------------------------------------------------------ */

const applyCarFields = (car, body) => {
  const fields = ["brand", "model", "category", "location", "description", "transmission", "fuelType"];
  for (const field of fields) {
    if (body[field] !== undefined) car[field] = String(body[field]).trim();
  }
  for (const field of ["year", "pricePerDay", "seats"]) {
    if (body[field] !== undefined) {
      const numeric = Number(body[field]);
      if (!Number.isFinite(numeric)) throw new Error(`Invalid ${field}.`);
      car[field] = numeric;
    }
  }
  if (body.isAvailable !== undefined) {
    car.isAvailable = body.isAvailable === true || body.isAvailable === "true";
  }
  if (body.status && ["pending", "approved", "rejected"].includes(body.status)) {
    car.status = body.status;
  }
};

const normaliseImages = (images) => {
  if (!Array.isArray(images)) return undefined;
  return images
    .map((image) => (typeof image === "string" ? image.trim() : image?.url))
    .filter(Boolean)
    .map((url) => ({ url, publicId: "" }));
};

export const createCarAdmin = async (req, res, next) => {
  try {
    const { owner, brand, model, year, category, location, pricePerDay } = req.body || {};
    if (!owner || !mongoose.isValidObjectId(owner)) return fail(res, 400, "Select a valid car owner.");
    if (!brand || !model || !year || !category || !location || pricePerDay === undefined) {
      return fail(res, 400, "brand, model, year, category, location and pricePerDay are required.");
    }
    const ownerUser = await User.findOne({ _id: owner, role: "owner" }).select("_id");
    if (!ownerUser) return fail(res, 404, "Owner account not found.");

    const car = new Car({ owner });
    applyCarFields(car, req.body);
    const images = normaliseImages(req.body.images);
    car.images = images?.length ? images : [{ url: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1200&q=80", publicId: "" }];
    if (!car.status) car.status = "approved";
    await car.save();
    return res.status(201).json({ status: "SUCCESS", message: "Car created by admin.", car });
  } catch (error) {
    if (error.message?.startsWith("Invalid")) return fail(res, 400, error.message);
    next(error);
  }
};

export const updateCarAdmin = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid car ID.");
    const car = await Car.findById(req.params.id);
    if (!car) return fail(res, 404, "Car not found.");
    applyCarFields(car, req.body || {});
    const images = normaliseImages(req.body?.images);
    if (images?.length) car.images = images;
    await car.save();
    return res.json({ status: "SUCCESS", message: "Car updated by admin.", car });
  } catch (error) {
    if (error.message?.startsWith("Invalid")) return fail(res, 400, error.message);
    next(error);
  }
};

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export const getAdminSettings = async (req, res, next) => {  try {
    const settings = await getSiteSettings();
    return res.json({ status: "SUCCESS", settings });
  } catch (error) { next(error); }
};

export const updateAdminSettings = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    const allowed = ["siteName", "supportEmail", "supportPhone", "supportAddress", "currency"];
    for (const field of allowed) {
      if (req.body[field] !== undefined) {
        const value = String(req.body[field]).trim();
        if (!value) return fail(res, 400, `${field} cannot be empty.`);
        settings[field] = field === "currency" ? value.toUpperCase() : value;
      }
    }
    if (req.body.supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.supportEmail)) {
      return fail(res, 400, "Enter a valid support email address.");
    }
    await settings.save();
    return res.json({ status: "SUCCESS", message: "Settings saved.", settings });
  } catch (error) { next(error); }
};

/* ------------------------------------------------------------------ */
/* Server status (admin only)                                           */
/* ------------------------------------------------------------------ */

export const getServerStatus = async (req, res, next) => {
  try {
    const port = Number(process.env.PORT) || 5000;
    const forwardedHttps = req.headers["x-forwarded-proto"] === "https";
    const scheme = req.secure || forwardedHttps ? "https" : "http";
    const database = databaseStatus();
    const tunnel = tunnelStatus();
    const realtime = getRealtimeStats();
    const frontendBuilt = fs.existsSync(path.join(REPO_ROOT, "frontend", "dist", "index.html"));

    return res.json({
      status: "SUCCESS",
      server: {
        pid: process.pid,
        environment: process.env.NODE_ENV || "development",
        nodeVersion: process.version,
        uptimeSeconds: uptimeSeconds(),
        startedAt: new Date(Date.now() - process.uptime() * 1000).toISOString(),
        memory: memoryUsage(),
        requestOrigin: `${scheme}://${req.headers.host}`,
      },
      database,
      realtime: { ...realtime, serverRunning: Boolean(getIO()) },
      frontend: { built: frontendBuilt, servedByBackend: frontendBuilt },
      network: {
        localUrl: `${scheme}://localhost:${port}`,
        lanUrls: lanAddresses().map((address) => `${scheme}://${address}:${port}`),
        publicUrl: tunnel.publicUrl || tunnel.configuredUrl || "",
        tunnel: { running: tunnel.running, mode: tunnel.mode },
      },
      errors: recentErrors(),
    });
  } catch (error) {
    next(error);
  }
};
