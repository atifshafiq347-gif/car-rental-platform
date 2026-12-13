import mongoose from "mongoose";
import Car from "../models/Car.js";
import Booking from "../models/Booking.js";
import DriverAssignment from "../models/DriverAssignment.js";
import DriverProfile from "../models/DriverProfile.js";
import Trip from "../models/Trip.js";
import {
  DAY_MS,
  PROMO_CODES,
  driverFeePerDay,
  pricingFor,
  promoRate,
} from "../utils/pricing.js";

const DRIVER_FEE_PER_DAY = driverFeePerDay();
const ACTIVE_TRIP_STATUSES = ["assigned", "accepted", "arriving", "in_progress"];

const fail = (res, statusCode, message) =>
  res.status(statusCode).json({ status: "ERROR", message });

const validDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const parsePoint = (value) => {
  if (!value || typeof value !== "object") return undefined;
  const lat = Number(value.lat);
  const lng = Number(value.lng);
  return {
    address: String(value.address || "").trim().slice(0, 300),
    ...(Number.isFinite(lat) && lat >= -90 && lat <= 90 ? { lat } : {}),
    ...(Number.isFinite(lng) && lng >= -180 && lng <= 180 ? { lng } : {}),
  };
};

// POST /api/bookings/estimate - price breakdown without creating a booking.
export const estimateBooking = async (req, res, next) => {
  try {
    const { carId, startDate, endDate } = req.body;
    if (!mongoose.isValidObjectId(carId)) return fail(res, 400, "Invalid carId.");
    const start = validDate(startDate);
    const end = validDate(endDate);
    if (!start || !end || end <= start) return fail(res, 400, "Provide valid startDate and endDate.");
    const car = await Car.findById(carId).select("pricePerDay status isAvailable");
    if (!car || car.status !== "approved") return fail(res, 400, "Car is not available for booking.");
    const totalDays = Math.ceil((end.getTime() - start.getTime()) / DAY_MS);
    if (totalDays < 1) return fail(res, 400, "The selected booking duration is invalid.");
    const promoCode = String(req.body.promoCode || "").trim().toUpperCase();
    if (promoCode && !PROMO_CODES[promoCode]) {
      return fail(res, 400, "The promo code is invalid or has expired.");
    }
    const bookingType = req.body.bookingType === "with_driver" ? "with_driver" : "self_drive";
    const conflict = await Booking.findOne({
      car: car._id,
      status: { $in: ["pending", "confirmed"] },
      startDate: { $lt: end },
      endDate: { $gt: start },
    }).select("_id");
    const pricing = pricingFor({
      totalDays,
      pricePerDay: Number(car.pricePerDay),
      promoCode,
      bookingType,
    });
    return res.json({
      status: "SUCCESS",
      quote: {
        totalDays,
        pricePerDay: car.pricePerDay,
        driverFeePerDay: DRIVER_FEE_PER_DAY,
        driverFee: pricing.driverFee,
        discountAmount: pricing.discountAmount,
        subtotal: pricing.subtotal,
        totalPrice: pricing.totalPrice,
        currency: process.env.STRIPE_CURRENCY?.toUpperCase() || "USD",
        availableForDates: !conflict,
        bookingType,
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/bookings — user only
// A short atomic lock on the car document prevents two requests from passing
// the overlap check at the same time, including across multiple Node processes.
export const createBooking = async (req, res, next) => {
  let lockToken;
  let lockedCarId;
  try {
    const { carId, startDate, endDate } = req.body;
    const pickupLocation = String(req.body.pickupLocation || "").trim().slice(0, 200);
    const dropoffLocation = String(req.body.dropoffLocation || "").trim().slice(0, 200);
    const bookingType =
      req.body.bookingType === "with_driver" || req.body.selfDrive === false || req.body.selfDrive === "false"
        ? "with_driver"
        : "self_drive";
    const selfDrive = bookingType === "self_drive";
    const pickupPoint = parsePoint(req.body.pickupPoint);
    const destinationPoint = parsePoint(req.body.destinationPoint);
    const promoCode = String(req.body.promoCode || "").trim().toUpperCase();

    if (!carId || !startDate || !endDate) {
      return fail(res, 400, "carId, startDate, and endDate are required.");
    }
    if (!mongoose.isValidObjectId(carId)) {
      return fail(res, 400, "Invalid carId.");
    }
    if (bookingType === "with_driver" && (!pickupLocation || !dropoffLocation)) {
      return fail(res, 400, "Pickup and destination are required when booking with a driver.");
    }

    const start = validDate(startDate);
    const end = validDate(endDate);
    if (!start || !end) {
      return fail(res, 400, "Please provide valid startDate and endDate.");
    }
    if (end <= start) {
      return fail(res, 400, "endDate must be after startDate.");
    }
    // Date-only bookings may start today, but not on a previous calendar day.
    const requestedDay = start.toISOString().slice(0, 10);
    const todayUtc = new Date().toISOString().slice(0, 10);
    if (requestedDay < todayUtc) {
      return fail(res, 400, "startDate cannot be in the past.");
    }

    const existingCar = await Car.findById(carId).select("owner status isAvailable pricePerDay location");
    if (!existingCar || existingCar.status !== "approved" || !existingCar.isAvailable) {
      return fail(res, 400, "Car is not available for booking.");
    }
    if (String(existingCar.owner) === String(req.user._id)) {
      return fail(res, 403, "You cannot book your own car.");
    }

    // Atomic compare-and-set lock. It expires automatically if the process crashes.
    lockToken = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const now = new Date();
    const lockedCar = await Car.findOneAndUpdate(
      {
        _id: carId,
        status: "approved",
        isAvailable: true,
        $or: [
          { bookingLockUntil: { $exists: false } },
          { bookingLockUntil: null },
          { bookingLockUntil: { $lt: now } },
        ],
      },
      {
        $set: {
          bookingLockToken: lockToken,
          bookingLockUntil: new Date(now.getTime() + 30_000),
        },
      },
      { returnDocument: "after" }
    );

    if (!lockedCar) {
      return fail(res, 409, "A booking request for this car is being processed. Please retry shortly.");
    }
    lockedCarId = lockedCar._id;

    const conflict = await Booking.findOne({
      car: lockedCar._id,
      status: { $in: ["pending", "confirmed"] },
      startDate: { $lt: end },
      endDate: { $gt: start },
    }).select("_id");

    if (conflict) {
      return fail(res, 409, "Car not available for selected dates");
    }

    const totalDays = Math.ceil((end.getTime() - start.getTime()) / DAY_MS);
    if (!Number.isSafeInteger(totalDays) || totalDays < 1) {
      return fail(res, 400, "The selected booking duration is invalid.");
    }

    const discountRate = promoRate(promoCode);
    if (promoCode && !discountRate) {
      return fail(res, 400, "The promo code is invalid or has expired.");
    }
    const pricing = pricingFor({
      totalDays,
      pricePerDay: Number(lockedCar.pricePerDay),
      promoCode,
      bookingType,
    });
    if (!Number.isFinite(pricing.totalPrice) || pricing.totalPrice < 0) {
      return fail(res, 400, "The calculated booking price is invalid.");
    }

    const [booking] = await Booking.create([{
      car: lockedCar._id,
      user: req.user._id,
      owner: lockedCar.owner,
      startDate: start,
      endDate: end,
      pickupLocation: pickupLocation || existingCar.location || "",
      dropoffLocation: dropoffLocation || pickupLocation || existingCar.location || "",
      pickupPoint: pickupPoint || (pickupLocation ? { address: pickupLocation } : undefined),
      destinationPoint: destinationPoint || (dropoffLocation ? { address: dropoffLocation } : undefined),
      selfDrive,
      bookingType,
      driverFee: pricing.driverFee,
      promoCode: discountRate ? promoCode : "",
      discountAmount: pricing.discountAmount,
      totalDays,
      totalPrice: pricing.totalPrice,
      status: "pending",
      paymentStatus: "unpaid",
    }]);

    const populatedBooking = await Booking.findById(booking._id)
      .populate("car")
      .populate("user", "name email")
      .populate("owner", "name email");

    return res.status(201).json({
      status: "SUCCESS",
      message: "Booking created and is awaiting owner confirmation.",
      booking: populatedBooking,
    });
  } catch (error) {
    next(error);
  } finally {
    if (lockedCarId && lockToken) {
      try {
        await Car.updateOne(
          { _id: lockedCarId, bookingLockToken: lockToken },
          { $unset: { bookingLockToken: 1, bookingLockUntil: 1 } }
        );
      } catch (releaseError) {
        // The 30-second lock expiry is the fallback if release fails.
        console.error("Could not release booking lock:", releaseError.message);
      }
    }
  }
};

// GET /api/bookings/my-bookings — user sees own bookings
export const getMyBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .populate("car")
      .populate("owner", "name avatar")
      .populate("driver", "name avatar phone")
      .sort({ createdAt: -1 });

    return res.json({ status: "SUCCESS", count: bookings.length, bookings });
  } catch (error) {
    next(error);
  }
};

// GET /api/bookings/owner-bookings — owner sees bookings for their cars
export const getOwnerBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find({ owner: req.user._id })
      .populate("car")
      .populate("user", "name email phone")
      .populate("driver", "name avatar phone")
      .sort({ createdAt: -1 });

    const bookingIds = bookings.map((booking) => booking._id);
    const assignments = await DriverAssignment.find({
      booking: { $in: bookingIds },
      status: { $in: ["offered", "accepted"] },
    })
      .populate("driver", "name avatar phone")
      .lean();
    const assignmentByBooking = new Map(
      assignments.map((assignment) => [String(assignment.booking), assignment])
    );
    const withAssignments = bookings.map((booking) => ({
      ...booking.toObject(),
      activeAssignment: assignmentByBooking.get(String(booking._id)) || null,
    }));

    return res.json({ status: "SUCCESS", count: withAssignments.length, bookings: withAssignments });
  } catch (error) {
    next(error);
  }
};

// PUT /api/bookings/:id/status — owner or booking user, with role-specific transitions
export const updateBookingStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid booking ID.");
    }
    if (!["confirmed", "cancelled", "completed"].includes(status)) {
      return fail(res, 400, "status must be confirmed, cancelled, or completed.");
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) return fail(res, 404, "Booking not found.");

    const currentUserId = String(req.user._id);
    const isBookingUser = String(booking.user) === currentUserId;
    let bookingOwnerId = booking.owner ? String(booking.owner) : "";
    if (!bookingOwnerId) {
      const bookingCar = await Car.findById(booking.car).select("owner");
      bookingOwnerId = bookingCar?.owner ? String(bookingCar.owner) : "";
      if (bookingOwnerId) {
        booking.owner = bookingCar.owner;
      }
    }
    const isBookingOwner = bookingOwnerId === currentUserId;

    if (status === "confirmed") {
      if (!isBookingOwner) return fail(res, 403, "Only this car's owner can confirm the booking.");
      if (booking.status !== "pending") {
        return fail(res, 400, "Only pending bookings can be confirmed.");
      }
      booking.status = "confirmed";
    } else if (status === "cancelled") {
      if (!isBookingUser && !isBookingOwner) {
        return fail(res, 403, "Only the booking user or car owner can cancel this booking.");
      }
      if (!["pending", "confirmed"].includes(booking.status)) {
        return fail(res, 400, "Only pending or confirmed bookings can be cancelled.");
      }
      const activeTrip = await Trip.findOne({
        booking: booking._id,
        status: { $in: ACTIVE_TRIP_STATUSES },
      }).select("_id");
      if (activeTrip) {
        return fail(res, 409, "Cancel the active trip from the trip screen first.");
      }
      booking.status = "cancelled";
    } else if (status === "completed") {
      if (!isBookingOwner) return fail(res, 403, "Only this car's owner can complete the booking.");
      if (booking.status !== "confirmed") {
        return fail(res, 400, "Only confirmed bookings can be completed.");
      }
      if (new Date() < new Date(booking.endDate)) {
        return fail(res, 400, "A booking can only be completed after its endDate.");
      }
      booking.status = "completed";
    }

    await booking.save();

    if (status === "cancelled" && booking.bookingType === "with_driver") {
      const assignments = await DriverAssignment.find({
        booking: booking._id,
        status: { $in: ["offered", "accepted"] },
      }).select("driver");
      await DriverAssignment.updateMany(
        { booking: booking._id, status: { $in: ["offered", "accepted"] } },
        { $set: { status: "cancelled", respondedAt: new Date() } }
      );
      await Trip.updateMany(
        { booking: booking._id, status: { $in: ACTIVE_TRIP_STATUSES } },
        { $set: { status: "cancelled", cancelledAt: new Date(), cancelReason: "Booking cancelled" } }
      );
      await Promise.all(
        assignments.map((assignment) =>
          DriverProfile.updateOne(
            { user: assignment.driver },
            [{ $set: { availability: { $cond: ["$isOnline", "available", "offline"] } } }],
            { updatePipeline: true }
          )
        )
      );
    }

    const populatedBooking = await Booking.findById(booking._id)
      .populate("car")
      .populate("user", "name email")
      .populate("owner", "name email");

    return res.json({
      status: "SUCCESS",
      message: `Booking status updated to ${booking.status}.`,
      booking: populatedBooking,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/bookings — admin only
export const getAllBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find()
      .populate("car")
      .populate("user", "name email")
      .populate("owner", "name email")
      .populate("driver", "name email phone")
      .sort({ createdAt: -1 });

    return res.json({ status: "SUCCESS", count: bookings.length, bookings });
  } catch (error) {
    next(error);
  }
};
