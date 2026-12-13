import mongoose from "mongoose";

// A single settings document is shared across the platform. `key` makes the
// singleton explicit and keeps room for future scoped setting groups.
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "site", index: true },
    siteName: { type: String, trim: true, default: "DriveEasy", maxlength: 80 },
    supportEmail: { type: String, trim: true, lowercase: true, default: "support@driveeasy.local", maxlength: 120 },
    supportPhone: { type: String, trim: true, default: "+92 300 0000000", maxlength: 40 },
    supportAddress: { type: String, trim: true, default: "Lahore, Pakistan", maxlength: 200 },
    currency: { type: String, trim: true, uppercase: true, default: "USD", minlength: 3, maxlength: 3 },
  },
  { timestamps: true }
);

const Setting = mongoose.models.Setting || mongoose.model("Setting", settingSchema);

export const getSiteSettings = async () => {
  const existing = await Setting.findOne({ key: "site" });
  if (existing) return existing;
  return Setting.create({ key: "site" });
};

export default Setting;
