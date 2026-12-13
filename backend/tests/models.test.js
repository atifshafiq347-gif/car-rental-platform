import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";

import User from "../models/User.js";
import Booking from "../models/Booking.js";
import Payment from "../models/Payment.js";
import Car from "../models/Car.js";

const validationError = async (document) => {
  try {
    await document.validate();
    return null;
  } catch (error) {
    return error;
  }
};

test("User validation rejects malformed email and short passwords", async () => {
  const bad = new User({ name: "A", email: "not-an-email", password: "short" });
  const errors = (await validationError(bad)).errors;
  assert.ok(errors.email);
  assert.ok(errors.password);

  const good = new User({ name: "A", email: "a@example.com", password: "longenough" });
  assert.equal(await validationError(good), null);
});

test("User roles are restricted to the four supported actors", async () => {
  const user = new User({ name: "A", email: "a@example.com", password: "longenough", role: "superadmin" });
  assert.ok((await validationError(user)).errors.role);
});

test("Booking requires dates, days and a total", async () => {
  const booking = new Booking({
    car: new mongoose.Types.ObjectId(),
    user: new mongoose.Types.ObjectId(),
    owner: new mongoose.Types.ObjectId(),
  });
  const errors = (await validationError(booking)).errors;
  assert.ok(errors.startDate);
  assert.ok(errors.endDate);
  assert.ok(errors.totalDays);
  assert.ok(errors.totalPrice);
});

test("Booking status and payment status enums are enforced", async () => {
  const base = {
    car: new mongoose.Types.ObjectId(),
    user: new mongoose.Types.ObjectId(),
    owner: new mongoose.Types.ObjectId(),
    startDate: new Date(),
    endDate: new Date(Date.now() + 86400000),
    totalDays: 1,
    totalPrice: 10,
  };
  assert.ok((await validationError(new Booking({ ...base, status: "refunded" }))).errors.status);
  assert.ok((await validationError(new Booking({ ...base, paymentStatus: "failed" }))).errors.paymentStatus);
  assert.equal(await validationError(new Booking(base)), null);
});

test("Payment currency is uppercase and three letters", async () => {
  const base = {
    booking: new mongoose.Types.ObjectId(),
    user: new mongoose.Types.ObjectId(),
    amount: 10,
  };
  const payment = new Payment({ ...base, currency: "usd" });
  assert.equal(payment.currency, "USD");
  assert.ok((await validationError(new Payment({ ...base, currency: "US" }))).errors.currency);
});

test("Car pricing cannot be negative", async () => {
  const car = new Car({
    owner: new mongoose.Types.ObjectId(),
    brand: "Toyota",
    model: "Corolla",
    year: 2020,
    category: "Sedan",
    location: "Lahore",
    pricePerDay: -5,
  });
  assert.ok((await validationError(car)).errors.pricePerDay);
});
