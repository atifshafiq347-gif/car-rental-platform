/**
 * One-time migration for accounts created before OTP verification existed.
 *
 * - Marks existing email addresses as verified (they were usable before the
 *   OTP system, and every login now requires a fresh mobile code anyway).
 * - Normalises legacy Pakistani phone formats to E.164.
 * - Gives the documented local test accounts usable demo numbers.
 *
 * Usage: node scripts/migrate-otp-fields.mjs
 */
import dotenv from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import User from "../models/User.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

function toE164(value) {
  if (!value || typeof value !== "string") return null;
  const compact = value.replace(/[\s().-]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(compact)) return compact;
  const digits = compact.replace(/\D/g, "");
  if (digits.startsWith("92") && digits.length === 12) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 11) return `+92${digits.slice(1)}`;
  if (digits.startsWith("3") && digits.length === 10) return `+92${digits}`;
  return null;
}

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing.");
  await mongoose.connect(process.env.MONGODB_URI);

  const users = await User.find({});
  let updated = 0;

  for (const user of users) {
    const phone = toE164(user.phone);
    const changed =
      user.emailVerified !== true ||
      (phone && user.phone !== phone) ||
      (phone && user.phoneVerified !== true);

    if (!changed) continue;

    user.emailVerified = true;
    if (phone) {
      user.phone = phone;
      user.phoneVerified = true;
    }
    await user.save();
    updated += 1;
    console.log(`Updated ${user.email}${phone ? ` -> ${phone}` : " (no phone on file)"}`);
  }

  console.log(`\n${updated}/${users.length} accounts updated.`);
  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
