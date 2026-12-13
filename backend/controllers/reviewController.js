import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Car from "../models/Car.js";
import Review from "../models/Review.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });

// POST /api/reviews — authenticated customer, only for their completed booking
export const createReview = async (req, res, next) => {
  try {
    const { bookingId, rating, comment = "" } = req.body;
    if (!bookingId || !mongoose.isValidObjectId(bookingId)) return fail(res, 400, "A valid bookingId is required.");
    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return fail(res, 400, "rating must be a whole number from 1 to 5.");
    }
    if (typeof comment !== "string" || comment.length > 2000) return fail(res, 400, "comment must be text up to 2000 characters.");

    const booking = await Booking.findById(bookingId);
    if (!booking) return fail(res, 404, "Booking not found.");
    if (String(booking.user) !== String(req.user._id)) return fail(res, 403, "You can only review your own bookings.");
    if (booking.status !== "completed") return fail(res, 400, "You can review a car only after the booking is completed.");

    const existing = await Review.findOne({ booking: booking._id });
    if (existing) return fail(res, 409, "A review has already been submitted for this booking.");
    const car = await Car.findById(booking.car).select("_id");
    if (!car) return fail(res, 404, "The car for this booking no longer exists.");

    const review = await Review.create({ user: req.user._id, car: car._id, booking: booking._id, rating: numericRating, comment: comment.trim() });
    await review.populate("user", "name avatar");
    return res.status(201).json({ status: "SUCCESS", message: "Review created successfully.", review });
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, "A review has already been submitted for this booking.");
    next(error);
  }
};

// GET /api/reviews/:carId — public, visible reviews only
export const getCarReviews = async (req, res, next) => {
  try {
    const { carId } = req.params;
    if (!mongoose.isValidObjectId(carId)) return fail(res, 400, "Invalid car ID.");
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const filter = { car: carId, moderationStatus: "visible" };
    const [reviews, total, summary] = await Promise.all([
      Review.find(filter).populate("user", "name avatar").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Review.countDocuments(filter),
      Review.aggregate([{ $match: { car: new mongoose.Types.ObjectId(carId), moderationStatus: "visible" } }, { $group: { _id: null, averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } }]),
    ]);
    return res.json({ status: "SUCCESS", reviews, summary: { averageRating: Number((summary[0]?.averageRating || 0).toFixed(2)), reviewCount: total }, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

// DELETE /api/reviews/:id — review owner or admin
export const deleteReview = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid review ID.");
    const review = await Review.findById(req.params.id);
    if (!review) return fail(res, 404, "Review not found.");
    if (req.user.role !== "admin" && String(review.user) !== String(req.user._id)) return fail(res, 403, "You can delete only your own review.");
    await review.deleteOne();
    return res.json({ status: "SUCCESS", message: "Review deleted successfully." });
  } catch (error) { next(error); }
};
