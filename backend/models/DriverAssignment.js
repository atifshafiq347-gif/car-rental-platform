import mongoose from "mongoose";

const driverAssignmentSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      index: true,
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    car: { type: mongoose.Schema.Types.ObjectId, ref: "Car" },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    assignedByRole: { type: String, enum: ["admin", "owner"], required: true },

    status: {
      type: String,
      enum: ["offered", "accepted", "rejected", "cancelled", "expired", "completed"],
      default: "offered",
      index: true,
    },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: "" },
    offeredAt: { type: Date, default: Date.now },
    respondBy: Date,
    respondedAt: Date,
  },
  { timestamps: true }
);

driverAssignmentSchema.index({ driver: 1, status: 1, createdAt: -1 });
// Only one live offer/assignment may exist per booking. Rejected/cancelled
// history rows are excluded so a booking can be reassigned safely.
driverAssignmentSchema.index(
  { booking: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["offered", "accepted"] } },
    name: "one_active_assignment_per_booking",
  }
);

const DriverAssignment =
  mongoose.models.DriverAssignment ||
  mongoose.model("DriverAssignment", driverAssignmentSchema);

export default DriverAssignment;
