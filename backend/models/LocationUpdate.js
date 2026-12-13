import mongoose from "mongoose";

// Short-lived GPS breadcrumbs for an active trip. A TTL index removes them
// automatically so no customer's movement history is kept indefinitely.
const locationUpdateSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, index: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: "Trip" },
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
    heading: { type: Number, min: 0, max: 360, default: 0 },
    speed: { type: Number, min: 0, default: 0 },
    accuracy: { type: Number, min: 0, default: 0 },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 },
  },
  { versionKey: false }
);

locationUpdateSchema.index({ booking: 1, createdAt: -1 });

const LocationUpdate =
  mongoose.models.LocationUpdate || mongoose.model("LocationUpdate", locationUpdateSchema);

export default LocationUpdate;
