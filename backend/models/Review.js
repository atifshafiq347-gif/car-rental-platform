import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  car: { type: mongoose.Schema.Types.ObjectId, ref: "Car", required: true, index: true },
  booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, unique: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5, validate: { validator: Number.isInteger, message: "Rating must be a whole number from 1 to 5" } },
  comment: { type: String, default: "", trim: true, maxlength: 2000 },
  moderationStatus: { type: String, enum: ["pending", "visible", "hidden", "flagged"], default: "pending", index: true },
  moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  moderatedAt: Date
}, { timestamps: true });

reviewSchema.index({ car: 1, moderationStatus: 1, createdAt: -1 });
export default mongoose.models.Review || mongoose.model("Review", reviewSchema);
