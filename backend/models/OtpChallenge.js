import mongoose from "mongoose";

/**
 * A single one-time-password challenge.
 *
 * The plain code is never stored: only an HMAC digest is persisted. Challenges
 * expire automatically through a TTL index so abandoned registrations and
 * login attempts do not accumulate in the database.
 */
const otpChallengeSchema = new mongoose.Schema(
  {
    purpose: {
      type: String,
      enum: ["register", "login", "reset"],
      required: true,
      index: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    phone: {
      type: String,
      trim: true,
    },

    codeHash: {
      type: String,
      required: true,
      select: false,
    },

    channels: {
      type: [String],
      default: [],
    },

    attempts: {
      type: Number,
      default: 0,
    },

    maxAttempts: {
      type: Number,
      default: 6,
    },

    resendCount: {
      type: Number,
      default: 0,
    },

    resendAvailableAt: {
      type: Date,
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    consumedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

// MongoDB deletes the document shortly after it expires.
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpChallengeSchema.index({ user: 1, purpose: 1, createdAt: -1 });

const OtpChallenge =
  mongoose.models.OtpChallenge ||
  mongoose.model("OtpChallenge", otpChallengeSchema);

export default OtpChallenge;
