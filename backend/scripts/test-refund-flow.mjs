/**
 * Live refund-flow test.
 *
 * Creates an admin, customer, owner, car, cancelled paid booking and a sandbox
 * payment directly in MongoDB, then calls the real admin refund endpoint.
 * Verifies the policy amount, the payment/booking state and the rejection
 * cases. Removes all test data afterwards.
 *
 * Prereqs: backend running on :5000.
 * Usage (backend/): npm run test:refund
 */
import assert from "node:assert/strict";
import path from "node:path";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const { default: User } = await import("../models/User.js");
const { default: Car } = await import("../models/Car.js");
const { default: Booking } = await import("../models/Booking.js");
const { default: Payment } = await import("../models/Payment.js");

const BASE = (process.env.API_BASE_URL || "http://127.0.0.1:5000/api").replace(/\/$/, "");
const stamp = Date.now();
let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ""}`);
    process.exitCode = 1;
  }
}

async function request(pathname, { method = "GET", token, body } = {}) {
  const response = await fetch(`${BASE}${pathname}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { response, data };
}

await mongoose.connect(process.env.MONGODB_URI);

const password = "Testpass123!";
const [admin, customer, owner] = await Promise.all([
  User.create({ name: "Refund Admin", email: `refund-admin-${stamp}@test.local`, password, role: "admin" }),
  User.create({ name: "Refund Customer", email: `refund-customer-${stamp}@test.local`, password, role: "user" }),
  User.create({ name: "Refund Owner", email: `refund-owner-${stamp}@test.local`, password, role: "owner", ownerApproved: true, ownerApprovalStatus: "approved" }),
]);
const car = await Car.create({
  owner: owner._id,
  brand: "Refund",
  model: "Tester",
  year: 2024,
  category: "Sedan",
  location: "Test City",
  pricePerDay: 50,
  status: "approved",
  isAvailable: true,
});

const token = jwt.sign({ id: String(admin._id) }, process.env.JWT_SECRET, { expiresIn: "1h" });

async function makeBooking({ startInHours, status = "cancelled", paymentStatus = "paid" }) {
  const startDate = new Date(Date.now() + startInHours * 3_600_000);
  const booking = await Booking.create({
    car: car._id,
    user: customer._id,
    owner: owner._id,
    startDate,
    endDate: new Date(startDate.getTime() + 86_400_000),
    totalDays: 1,
    totalPrice: 100,
    status,
    paymentStatus,
  });
  const payment = await Payment.create({
    booking: booking._id,
    user: customer._id,
    amount: 100,
    currency: "USD",
    provider: "simulated",
    status: "succeeded",
    stripePaymentId: `sim_refund_${stamp}_${startInHours}_${booking._id}`,
  });
  return { booking, payment };
}

try {
  // Full refund: cancelled 72 hours before pickup (>= 48h).
  const full = await makeBooking({ startInHours: 72 });
  const fullResult = await request(`/admin/bookings/${full.booking._id}/refund`, {
    method: "POST",
    token,
  });
  check("Admin can refund a cancelled paid booking", fullResult.response.status === 200, JSON.stringify(fullResult.data));
  check("Full refund follows the 48h policy", fullResult.data?.refund?.amount === 100, JSON.stringify(fullResult.data?.refund));
  const fullPayment = await Payment.findById(full.payment._id);
  check("Payment is marked refunded", fullPayment.status === "refunded");
  const fullBooking = await Booking.findById(full.booking._id);
  check("Booking payment status becomes refunded", fullBooking.paymentStatus === "refunded");

  const repeat = await request(`/admin/bookings/${full.booking._id}/refund`, { method: "POST", token });
  check("A refund cannot be processed twice", repeat.response.status === 409, JSON.stringify(repeat.data));

  // Half refund: cancelled 30 hours before pickup (>= 24h, < 48h).
  const half = await makeBooking({ startInHours: 30 });
  const halfResult = await request(`/admin/bookings/${half.booking._id}/refund`, { method: "POST", token });
  check("Half refund follows the 24h policy", halfResult.data?.refund?.amount === 50, JSON.stringify(halfResult.data?.refund));
  const halfPayment = await Payment.findById(half.payment._id);
  check("Partial refund keeps a partially_refunded status", halfPayment.status === "partially_refunded");
  const halfBooking = await Booking.findById(half.booking._id);
  check("Partially refunded booking stays paid", halfBooking.paymentStatus === "paid");

  // No refund: cancelled 5 hours before pickup.
  const none = await makeBooking({ startInHours: 5 });
  const noneResult = await request(`/admin/bookings/${none.booking._id}/refund`, { method: "POST", token });
  check("No refund is due under 24 hours", noneResult.response.status === 409, JSON.stringify(noneResult.data));

  // Only cancelled bookings are refundable.
  const active = await makeBooking({ startInHours: 72, status: "confirmed", paymentStatus: "paid" });
  const activeResult = await request(`/admin/bookings/${active.booking._id}/refund`, { method: "POST", token });
  check("Confirmed bookings cannot be refunded", activeResult.response.status === 409, JSON.stringify(activeResult.data));

  // Authorization: a customer cannot call the admin endpoint.
  const customerToken = jwt.sign({ id: String(customer._id) }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const unauthorised = await request(`/admin/bookings/${none.booking._id}/refund`, {
    method: "POST",
    token: customerToken,
  });
  check("Customers cannot process refunds", unauthorised.response.status === 403, JSON.stringify(unauthorised.data));
} finally {
  await Promise.all([
    User.deleteMany({ _id: { $in: [admin._id, customer._id, owner._id] } }),
    Car.deleteOne({ _id: car._id }),
    Booking.deleteMany({ owner: owner._id }),
    Payment.deleteMany({ user: customer._id }),
  ]);
  await mongoose.disconnect();
}

console.log(`\n${passed} passed, ${failed} failed`);
