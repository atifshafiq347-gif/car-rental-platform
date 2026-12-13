/**
 * Safe, additive migration for the Smart Car Rental upgrade.
 *
 * - Backfills bookingType/selfDrive on existing bookings (no documents deleted).
 * - Creates every new index (including partial unique indexes for driver
 *   assignments and active trips) and reports duplicates instead of crashing.
 * - Leaves users, cars, payments, reviews and bookings intact.
 *
 * Usage (backend/): npm run migrate:smart
 */
import path from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const { default: Booking } = await import("../models/Booking.js");
const { default: User } = await import("../models/User.js");
const { default: DriverProfile } = await import("../models/DriverProfile.js");
const { default: DriverAssignment } = await import("../models/DriverAssignment.js");
const { default: Trip } = await import("../models/Trip.js");
const { default: ChatConversation } = await import("../models/ChatConversation.js");
const { default: ChatMessage } = await import("../models/ChatMessage.js");
const { default: LocationUpdate } = await import("../models/LocationUpdate.js");
const { default: EmergencyAlert } = await import("../models/EmergencyAlert.js");
const { default: SavedLocation } = await import("../models/SavedLocation.js");
const { default: RentalAgreement } = await import("../models/RentalAgreement.js");
const { default: DriverReview } = await import("../models/DriverReview.js");
const { default: FavouriteCar } = await import("../models/FavouriteCar.js");

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI missing from backend/.env");
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`Connected to ${mongoose.connection.host} / ${mongoose.connection.name}`);

  const bookingsBefore = await Booking.countDocuments();
  const usersBefore = await User.countDocuments();
  console.log(`Existing records: ${usersBefore} users, ${bookingsBefore} bookings (nothing is deleted).`);

  // Backfill only missing fields; explicit values stay untouched.
  const backfill = await Booking.updateMany(
    { bookingType: { $exists: false } },
    [
      {
        $set: {
          bookingType: { $cond: [{ $eq: ["$selfDrive", false] }, "with_driver", "self_drive"] },
          driverFee: { $ifNull: ["$driverFee", 0] },
        },
      },
    ],
    { updatePipeline: true }
  );
  console.log(`Backfilled bookingType on ${backfill.modifiedCount} bookings.`);

  const models = [
    ["User", User],
    ["DriverProfile", DriverProfile],
    ["DriverAssignment", DriverAssignment],
    ["Trip", Trip],
    ["ChatConversation", ChatConversation],
    ["ChatMessage", ChatMessage],
    ["LocationUpdate", LocationUpdate],
    ["EmergencyAlert", EmergencyAlert],
    ["SavedLocation", SavedLocation],
    ["RentalAgreement", RentalAgreement],
    ["DriverReview", DriverReview],
    ["FavouriteCar", FavouriteCar],
  ];

  for (const [name, model] of models) {
    try {
      await model.createIndexes();
      console.log(`Indexes ready: ${name}`);
    } catch (error) {
      console.warn(`Index warning for ${name}: ${error.message}`);
    }
  }

  try {
    await Booking.createIndexes();
    console.log("Indexes ready: Booking");
  } catch (error) {
    console.warn(`Index warning for Booking: ${error.message}`);
  }

  console.log("Migration complete. Existing accounts, cars, bookings and payments were preserved.");
}

try {
  await main();
} finally {
  await mongoose.disconnect();
}
