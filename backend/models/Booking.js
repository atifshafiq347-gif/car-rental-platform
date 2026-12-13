import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    car: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Car",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    pickupLocation: { type: String, trim: true, default: "" },
    dropoffLocation: { type: String, trim: true, default: "" },
    selfDrive: { type: Boolean, default: true },
    // Driver-assisted rides are additive: existing bookings default to
    // self_drive and keep working with the exact same status lifecycle.
    bookingType: {
      type: String,
      enum: ["self_drive", "with_driver"],
      default: "self_drive",
      index: true,
    },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    driverFee: { type: Number, default: 0, min: 0 },
    pickupPoint: {
      address: { type: String, trim: true, maxlength: 300, default: "" },
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
    },
    destinationPoint: {
      address: { type: String, trim: true, maxlength: 300, default: "" },
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
    },
    promoCode: { type: String, trim: true, uppercase: true, default: "" },
    discountAmount: { type: Number, default: 0, min: 0 },
    totalDays: { type: Number, required: true, min: 1 },
    totalPrice: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled", "completed"],
      default: "pending",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "refunded"],
      default: "unpaid",
    },
  },
  { timestamps: true }
);

bookingSchema.index({ car: 1, status: 1, startDate: 1, endDate: 1 });
bookingSchema.index({ driver: 1, bookingType: 1, status: 1 });
bookingSchema.index({ bookingType: 1, status: 1, createdAt: -1 });

const Booking = mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
export default Booking;
