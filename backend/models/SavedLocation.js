import mongoose from "mongoose";

const savedLocationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    label: { type: String, required: true, trim: true, maxlength: 80 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
  },
  { timestamps: true }
);

savedLocationSchema.index({ user: 1, label: 1 }, { unique: true });

const SavedLocation =
  mongoose.models.SavedLocation || mongoose.model("SavedLocation", savedLocationSchema);

export default SavedLocation;
