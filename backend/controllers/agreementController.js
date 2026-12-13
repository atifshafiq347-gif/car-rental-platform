import mongoose from "mongoose";

import Booking from "../models/Booking.js";
import RentalAgreement from "../models/RentalAgreement.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });

const AGREEMENT_VERSION = "1.0";

export const getAgreement = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) return fail(res, 400, "Invalid booking ID.");
    const booking = await Booking.findOne({ _id: req.params.bookingId, user: req.user._id }).select(
      "_id status startDate endDate totalPrice"
    );
    if (!booking) return fail(res, 404, "Booking not found.");
    const agreement = await RentalAgreement.findOne({ booking: booking._id });
    return res.json({ status: "SUCCESS", agreement, booking, version: AGREEMENT_VERSION });
  } catch (error) {
    return next(error);
  }
};

export const acceptAgreement = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) return fail(res, 400, "Invalid booking ID.");
    const signerName = String(req.body.signerName || "").trim();
    if (signerName.length < 2) return fail(res, 400, "Type your full name to sign the agreement.");
    if (req.body.acceptedTerms !== true) return fail(res, 400, "You must accept the rental terms.");
    const booking = await Booking.findOne({ _id: req.params.bookingId, user: req.user._id }).select("_id");
    if (!booking) return fail(res, 404, "Booking not found.");
    const existing = await RentalAgreement.findOne({ booking: booking._id });
    if (existing) return fail(res, 409, "This agreement was already signed.");
    const agreement = await RentalAgreement.create({
      booking: booking._id,
      user: req.user._id,
      signerName: signerName.slice(0, 120),
      version: AGREEMENT_VERSION,
      acceptedTerms: true,
      ipAddress: String(req.ip || "").slice(0, 64),
    });
    return res.status(201).json({ status: "SUCCESS", message: "Rental agreement signed.", agreement });
  } catch (error) {
    return next(error);
  }
};
