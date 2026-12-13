import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
  booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, required: true, default: "PKR", uppercase: true, minlength: 3, maxlength: 3 },
  stripePaymentId: { type: String, trim: true, sparse: true, unique: true },
  status: { type: String, enum: ["pending", "processing", "succeeded", "failed", "refunded", "partially_refunded"], default: "pending", required: true, index: true },
  provider: { type: String, enum: ["stripe", "simulated", "mock", "wallet", "cash"], default: "stripe", index: true },
  method: { type: String, enum: ["card", "jazzcash", "easypaisa", "cash"], default: "card", index: true },
  cardBrand: { type: String, trim: true },
  cardLast4: { type: String, trim: true, maxlength: 4 },
  receiptNumber: { type: String, trim: true, sparse: true },
  failureCode: { type: String, trim: true },
  failureMessage: { type: String, trim: true },
  refundAmount: { type: Number, default: 0, min: 0 },
  refundReference: { type: String, trim: true, default: "" },
  refundedAt: Date
}, { timestamps: true });

paymentSchema.index({ booking: 1, createdAt: -1 });
// A booking can never have two successful payments for the same payer, even
// when two payment requests race each other.
paymentSchema.index(
  { booking: 1, user: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "succeeded" },
    name: "one_succeeded_payment_per_booking_user",
  }
);
export default mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
