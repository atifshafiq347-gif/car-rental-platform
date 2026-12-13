import mongoose from "mongoose";

const emergencyAlertSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    role: { type: String, enum: ["customer", "driver", "owner"], required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: "Trip" },
    message: { type: String, trim: true, maxlength: 1000, default: "" },
    location: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
      address: { type: String, trim: true, maxlength: 300, default: "" },
    },
    status: {
      type: String,
      enum: ["open", "acknowledged", "resolved"],
      default: "open",
      index: true,
    },
    acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    acknowledgedAt: Date,
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    resolvedAt: Date,
    adminNotes: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  { timestamps: true }
);

emergencyAlertSchema.index({ status: 1, createdAt: -1 });

const EmergencyAlert =
  mongoose.models.EmergencyAlert || mongoose.model("EmergencyAlert", emergencyAlertSchema);

export default EmergencyAlert;
