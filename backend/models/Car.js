import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  { timestamps: true }
);

const carSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    brand: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    year: { type: Number, required: true, min: 1950 },
    category: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    pricePerDay: { type: Number, required: true, min: 0 },
    description: { type: String, trim: true, maxlength: 3000, default: "" },
    transmission: { type: String, trim: true, default: "" },
    fuelType: { type: String, trim: true, default: "" },
    seats: { type: Number, min: 1, default: 5 },
    images: [{
      url: { type: String, required: true },
      publicId: { type: String, default: "" },
    }],
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    isAvailable: { type: Boolean, default: true, index: true },
    // Internal short-lived lock used to serialize booking conflict checks.
    bookingLockToken: { type: String, select: false },
    bookingLockUntil: { type: Date, select: false },
    reviews: [reviewSchema],
  },
  { timestamps: true }
);

carSchema.index({ status: 1, isAvailable: 1, location: 1, brand: 1, category: 1, pricePerDay: 1 });

const Car = mongoose.models.Car || mongoose.model("Car", carSchema);
export default Car;
