import mongoose from "mongoose";

const pushSubscriptionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    endpoint: { type: String, required: true, unique: true, trim: true, maxlength: 1000 },
    keys: {
      p256dh: { type: String, required: true, trim: true, maxlength: 500 },
      auth: { type: String, required: true, trim: true, maxlength: 500 },
    },
    userAgent: { type: String, trim: true, maxlength: 300, default: "" },
    lastUsedAt: Date,
  },
  { timestamps: true }
);

pushSubscriptionSchema.index({ user: 1, updatedAt: -1 });

const PushSubscription =
  mongoose.models.PushSubscription || mongoose.model("PushSubscription", pushSubscriptionSchema);

export default PushSubscription;
