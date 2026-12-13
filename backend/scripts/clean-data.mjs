import dotenv from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import User from "../models/User.js";
import Car from "../models/Car.js";
import Booking from "../models/Booking.js";
import Payment from "../models/Payment.js";
import Review from "../models/Review.js";
import Notification from "../models/Notification.js";
import OtpChallenge from "../models/OtpChallenge.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const models = [
  ["users", User],
  ["cars", Car],
  ["bookings", Booking],
  ["payments", Payment],
  ["reviews", Review],
  ["notifications", Notification],
  ["otp challenges", OtpChallenge],
];

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing.");
  await mongoose.connect(process.env.MONGODB_URI);

  for (const [label, model] of models) {
    const result = await model.deleteMany({});
    console.log(`${label}: removed ${result.deletedCount}`);
  }

  console.log("All application data has been removed.");
  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error.message || error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
