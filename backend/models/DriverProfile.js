import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["license", "cnic", "vehicle_registration", "insurance", "profile_photo", "other"],
      required: true,
    },
    label: { type: String, trim: true, maxlength: 120, default: "" },
    url: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true, default: "" },
    // "authenticated" assets are private and delivered via signed URLs.
    deliveryType: { type: String, enum: ["upload", "authenticated"], default: "upload" },
    status: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const pointSchema = new mongoose.Schema(
  {
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
    address: { type: String, trim: true, maxlength: 300, default: "" },
    updatedAt: Date,
  },
  { _id: false }
);

const driverProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    licenseNumber: { type: String, trim: true, maxlength: 60, default: "" },
    licenseExpiry: Date,
    experienceYears: { type: Number, min: 0, max: 70, default: 0 },
    bio: { type: String, trim: true, maxlength: 1000, default: "" },
    languages: [{ type: String, trim: true, maxlength: 40 }],
    serviceAreas: [{ type: String, trim: true, maxlength: 120 }],

    documents: [documentSchema],

    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending",
      index: true,
    },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,

    isOnline: { type: Boolean, default: false, index: true },
    availability: {
      type: String,
      enum: ["offline", "available", "busy"],
      default: "offline",
      index: true,
    },
    currentLocation: { type: pointSchema, default: undefined },
    lastSeenAt: Date,

    ratingAverage: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, default: 0 },
    totalTrips: { type: Number, min: 0, default: 0 },
    completedTrips: { type: Number, min: 0, default: 0 },
    cancelledTrips: { type: Number, min: 0, default: 0 },
    totalEarnings: { type: Number, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: "USD", minlength: 3, maxlength: 3 },
  },
  { timestamps: true }
);

driverProfileSchema.index({ approvalStatus: 1, availability: 1, isOnline: 1 });
driverProfileSchema.index({ "currentLocation.lat": 1, "currentLocation.lng": 1 });

const DriverProfile =
  mongoose.models.DriverProfile || mongoose.model("DriverProfile", driverProfileSchema);

export default DriverProfile;
