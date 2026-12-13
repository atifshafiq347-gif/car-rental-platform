import mongoose from "mongoose";

import Trip from "../models/Trip.js";
import Booking from "../models/Booking.js";
import DriverAssignment from "../models/DriverAssignment.js";
import DriverProfile from "../models/DriverProfile.js";
import LocationUpdate from "../models/LocationUpdate.js";
import ChatConversation from "../models/ChatConversation.js";
import User from "../models/User.js";
import { createNotification } from "../utils/notify.js";
import { emitToBooking, emitToUser } from "../realtime/socket.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });
const ACTIVE_TRIP_STATUSES = ["assigned", "accepted", "arriving", "in_progress"];

const idOf = (value) => String(value?._id || value || "");

const canViewTrip = (user, trip) => {
  if (!user || !trip) return false;
  if (user.role === "admin") return true;
  const userId = String(user._id);
  return (
    idOf(trip.customer) === userId ||
    idOf(trip.driver) === userId ||
    idOf(trip.owner) === userId
  );
};

const populateTrip = (query) =>
  query
    .populate("booking", "pickupLocation dropoffLocation startDate endDate totalPrice driverFee paymentStatus status")
    .populate("car", "brand model year category images location")
    .populate("customer", "name avatar phone")
    .populate("driver", "name avatar phone")
    .populate("owner", "name avatar phone");

export const getActiveTrip = async (req, res, next) => {
  try {
    const filter = { status: { $in: ACTIVE_TRIP_STATUSES } };
    if (req.user.role === "admin") {
      // Admin gets all active trips from the dedicated live-trips endpoint.
      return fail(res, 400, "Use /api/admin/live-trips for platform-wide monitoring.");
    }
    if (req.user.role === "owner") filter.owner = req.user._id;
    else if (req.user.role === "driver") filter.driver = req.user._id;
    else filter.customer = req.user._id;

    const trip = await populateTrip(Trip.findOne(filter).select("+pickupCode")).lean();
    if (!trip) return res.json({ status: "SUCCESS", trip: null });

    const isCustomer = String(trip.customer?._id) === String(req.user._id);
    if (!isCustomer) delete trip.pickupCode;
    return res.json({ status: "SUCCESS", trip });
  } catch (error) {
    return next(error);
  }
};

export const getTripByBooking = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) return fail(res, 400, "Invalid booking ID.");
    const trip = await populateTrip(Trip.findOne({ booking: req.params.bookingId }).select("+pickupCode")).lean();
    if (!trip) return fail(res, 404, "No trip exists for this booking.");
    if (!canViewTrip(req.user, trip)) return fail(res, 403, "You cannot view this trip.");
    const isCustomer = String(trip.customer?._id) === String(req.user._id);
    if (!isCustomer) delete trip.pickupCode;
    return res.json({ status: "SUCCESS", trip });
  } catch (error) {
    return next(error);
  }
};

export const getTripLocation = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid trip ID.");
    const trip = await Trip.findById(req.params.id).select(
      "customer driver owner status lastLocation booking"
    );
    if (!trip) return fail(res, 404, "Trip not found.");
    if (!canViewTrip(req.user, trip)) return fail(res, 403, "You cannot view this location.");

    const history = await LocationUpdate.find({ booking: trip.booking })
      .sort({ createdAt: -1 })
      .limit(20)
      .select("lat lng heading speed createdAt")
      .lean();
    return res.json({
      status: "SUCCESS",
      sharingActive: ACTIVE_TRIP_STATUSES.includes(trip.status),
      lastLocation: trip.lastLocation || null,
      trail: history.reverse(),
    });
  } catch (error) {
    return next(error);
  }
};

// REST fallback when a device cannot keep a Socket.IO connection alive.
const restLocationBuckets = new Map();
export const postTripLocation = async (req, res, next) => {
  try {
    if (req.user.role !== "driver") return fail(res, 403, "Only drivers share trip location.");
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid trip ID.");
    const key = String(req.user._id);
    const now = Date.now();
    if (now - (restLocationBuckets.get(key) || 0) < 3000) {
      return fail(res, 429, "Location updates are limited to one every 3 seconds.");
    }
    restLocationBuckets.set(key, now);

    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return fail(res, 400, "Invalid coordinates.");
    }
    const trip = await Trip.findOne({ _id: req.params.id, driver: req.user._id });
    if (!trip || !ACTIVE_TRIP_STATUSES.includes(trip.status)) {
      return fail(res, 404, "No active trip found for this driver.");
    }
    const updatedAt = new Date();
    const heading = Number(req.body.heading);
    const speed = Number(req.body.speed);
    const location = {
      lat,
      lng,
      heading: Number.isFinite(heading) ? Math.min(360, Math.max(0, heading)) : 0,
      speed: Number.isFinite(speed) ? Math.max(0, Math.min(400, speed)) : 0,
      updatedAt,
    };
    await Promise.all([
      LocationUpdate.create({ booking: trip.booking, driver: req.user._id, trip: trip._id, lat, lng, ...location }),
      Trip.updateOne({ _id: trip._id }, { $set: { lastLocation: location } }),
      DriverProfile.updateOne(
        { user: req.user._id },
        {
          $set: {
            "currentLocation.lat": lat,
            "currentLocation.lng": lng,
            "currentLocation.updatedAt": updatedAt,
            lastSeenAt: updatedAt,
          },
        }
      ),
    ]);
    emitToBooking(trip.booking, "location:update", {
      bookingId: String(trip.booking),
      driverId: String(req.user._id),
      ...location,
    });
    return res.json({ status: "SUCCESS", location });
  } catch (error) {
    return next(error);
  }
};

export const cancelTrip = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid trip ID.");
    const trip = await Trip.findById(req.params.id);
    if (!trip) return fail(res, 404, "Trip not found.");
    const isCustomer = String(trip.customer) === String(req.user._id);
    const isDriver = String(trip.driver) === String(req.user._id);
    const isAdmin = req.user.role === "admin";
    if (!isCustomer && !isDriver && !isAdmin) return fail(res, 403, "You cannot cancel this trip.");
    if (!ACTIVE_TRIP_STATUSES.includes(trip.status)) {
      return fail(res, 400, "Only an active trip can be cancelled.");
    }
    if (trip.status === "in_progress" && !isAdmin) {
      return fail(res, 400, "A trip in progress can only be cancelled by an administrator.");
    }

    const reason = String(req.body.reason || "").trim().slice(0, 500);
    const cancelled = await Trip.findOneAndUpdate(
      { _id: trip._id, status: trip.status },
      { $set: { status: "cancelled", cancelledAt: new Date(), cancelReason: reason } },
      { returnDocument: "after" }
    );
    if (!cancelled) return fail(res, 409, "The trip changed. Refresh and try again.");

    const booking = await Booking.findById(trip.booking).select("user owner driver status");
    await Promise.all([
      Booking.updateOne(
        { _id: trip.booking, status: { $in: ["pending", "confirmed"] } },
        { $set: { status: "cancelled" } }
      ),
      DriverAssignment.updateMany(
        { booking: trip.booking, status: { $in: ["offered", "accepted"] } },
        { $set: { status: "cancelled" } }
      ),
      ChatConversation.updateOne({ booking: trip.booking }, { $set: { driver: trip.driver } }),
      DriverProfile.updateOne(
        { user: trip.driver },
        [
          {
            $set: {
              availability: { $cond: ["$isOnline", "available", "offline"] },
              cancelledTrips: { $add: ["$cancelledTrips", 1] },
            },
          },
        ],
        { updatePipeline: true }
      ),
    ]);

    const otherParty = isCustomer ? trip.driver : booking?.user;
    if (otherParty) {
      await createNotification({
        recipient: otherParty,
        title: "Trip cancelled",
        message: `${req.user.name} cancelled the trip${reason ? `: ${reason}` : "."}`,
        type: "trip_update",
        relatedEntityType: "trip",
        relatedEntityId: trip._id,
      });
      emitToUser(otherParty, "trip:cancelled", { bookingId: trip.booking, tripId: trip._id, reason });
    }
    emitToBooking(trip.booking, "trip:update", { trip: { _id: trip._id, status: "cancelled" } });
    emitToBooking(trip.booking, "location:sharing_stopped", {
      bookingId: String(trip.booking),
      reason: "cancelled",
    });
    return res.json({ status: "SUCCESS", message: "Trip cancelled.", trip: cancelled });
  } catch (error) {
    return next(error);
  }
};

export const getTripDriver = async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id).select("driver customer");
    if (!trip) return fail(res, 404, "Trip not found.");
    if (!canViewTrip(req.user, trip)) return fail(res, 403, "You cannot view this driver.");
    const driver = await User.findById(trip.driver).select("name avatar phone");
    if (!driver) return fail(res, 404, "Driver not found.");
    const profile = await DriverProfile.findOne({ user: trip.driver }).select(
      "ratingAverage ratingCount completedTrips experienceYears bio languages"
    );
    return res.json({
      status: "SUCCESS",
      driver: {
        _id: driver._id,
        name: driver.name,
        avatar: driver.avatar,
        ...(String(trip.customer) === String(req.user._id) || req.user.role === "admin"
          ? { phone: driver.phone }
          : {}),
        ratingAverage: profile?.ratingAverage || 0,
        ratingCount: profile?.ratingCount || 0,
        completedTrips: profile?.completedTrips || 0,
        experienceYears: profile?.experienceYears || 0,
        bio: profile?.bio || "",
        languages: profile?.languages || [],
      },
    });
  } catch (error) {
    return next(error);
  }
};
