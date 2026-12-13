import mongoose from "mongoose";

const placeSchema = new mongoose.Schema(
  {
    address: { type: String, trim: true, maxlength: 300, default: "" },
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
  },
  { _id: false }
);

const tripSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true,
      index: true,
    },
    car: { type: mongoose.Schema.Types.ObjectId, ref: "Car", required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

    status: {
      type: String,
      enum: ["assigned", "accepted", "arriving", "in_progress", "completed", "cancelled"],
      default: "assigned",
      index: true,
    },

    pickup: { type: placeSchema, default: undefined },
    destination: { type: placeSchema, default: undefined },

    distanceKm: { type: Number, min: 0, default: 0 },
    durationMinutes: { type: Number, min: 0, default: 0 },
    fare: { type: Number, min: 0, default: 0 },
    driverEarnings: { type: Number, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: "USD", minlength: 3, maxlength: 3 },

    pickupCode: { type: String, select: false },
    pickupVerifiedAt: Date,
    startedAt: Date,
    completedAt: Date,
    cancelledAt: Date,
    cancelReason: { type: String, trim: true, maxlength: 500, default: "" },
    lastLocation: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
      heading: { type: Number, default: 0 },
      speed: { type: Number, default: 0 },
      updatedAt: Date,
    },
  },
  { timestamps: true }
);

tripSchema.index({ driver: 1, status: 1 });
tripSchema.index({ customer: 1, status: 1 });
tripSchema.index({ status: 1, updatedAt: -1 });
// One driver cannot be on two live trips at the same time, even under
// concurrent accept requests from two different assignments.
tripSchema.index(
  { driver: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["assigned", "accepted", "arriving", "in_progress"] },
    },
    name: "one_active_trip_per_driver",
  }
);

const Trip = mongoose.models.Trip || mongoose.model("Trip", tripSchema);
export default Trip;
