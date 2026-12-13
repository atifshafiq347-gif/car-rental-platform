import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  type: { type: String, enum: ["owner_approval", "listing_decision", "booking_request", "booking_decision", "payment_update", "booking_cancelled", "driver_approval", "driver_assignment", "driver_decision", "trip_update", "chat_message", "emergency", "system"], default: "system", required: true, index: true },
  relatedEntityType: { type: String, enum: ["car", "booking", "payment", "review", "user", "trip", "driver_assignment"] },
  relatedEntityId: { type: mongoose.Schema.Types.ObjectId },
  isRead: { type: Boolean, default: false, index: true },
  readAt: Date
}, { timestamps: true });

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
export default mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
