import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email",
      ],
    },

    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },

    role: {
      type: String,
      enum: ["user", "owner", "admin", "driver"],
      default: "user",
      required: true,
      index: true,
    },

    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },

    emailVerified: {
      type: Boolean,
      default: false,
    },

    phoneVerified: {
      type: Boolean,
      default: false,
    },

    avatar: {
      type: String,
      trim: true,
    },

    address: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },

    isBlocked: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Incremented on password change/reset; older JWTs become invalid.
    tokenVersion: {
      type: Number,
      default: 0,
    },

    // Brute-force protection for the password step of login.
    failedLoginAttempts: {
      type: Number,
      default: 0,
      select: false,
    },

    lockUntil: {
      type: Date,
      default: null,
      select: false,
    },

    ownerApproved: {
      type: Boolean,
      default: function () {
        return this.role === "owner" ? false : undefined;
      },
    },

    ownerApprovalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: function () {
        return this.role === "owner" ? "pending" : undefined;
      },
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Password ko database mein save karne se pehle hash karta hai
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// Login ke waqt password verify karta hai
userSchema.methods.matchPassword = function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

userSchema.index({ role: 1, isBlocked: 1 });

const User =
  mongoose.models.User || mongoose.model("User", userSchema);

export default User;