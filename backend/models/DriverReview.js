import mongoose from "mongoose";

const driverReviewSchema = new mongoose.Schema(
  {
    driver: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true,
      index: true,
    },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: "Trip" },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: { validator: Number.isInteger, message: "Rating must be a whole number from 1 to 5" },
    },
    comment: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  { timestamps: true }
);

driverReviewSchema.index({ driver: 1, createdAt: -1 });

const DriverReview =
  mongoose.models.DriverReview || mongoose.model("DriverReview", driverReviewSchema);

export default DriverReview;
