import mongoose from "mongoose";

const rentalAgreementSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true,
      index: true,
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    signerName: { type: String, required: true, trim: true, maxlength: 120 },
    version: { type: String, default: "1.0" },
    acceptedTerms: { type: Boolean, required: true },
    acceptedAt: { type: Date, default: Date.now },
    ipAddress: { type: String, trim: true, maxlength: 64, default: "" },
  },
  { timestamps: true }
);

const RentalAgreement =
  mongoose.models.RentalAgreement || mongoose.model("RentalAgreement", rentalAgreementSchema);

export default RentalAgreement;
