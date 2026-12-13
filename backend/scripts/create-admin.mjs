import dotenv from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import User from "../models/User.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";
const name = (process.env.ADMIN_NAME || "Administrator").trim();

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing.");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Set ADMIN_EMAIL to a valid email address.");
  }
  if (password.length < 8) {
    throw new Error("Set ADMIN_PASSWORD to at least 8 characters.");
  }

  await mongoose.connect(process.env.MONGODB_URI);

  let user = await User.findOne({ email });
  if (user) {
    user.name = name;
    user.role = "admin";
    user.isBlocked = false;
    user.emailVerified = true;
    user.password = password;
    await user.save();
    console.log(`Updated existing account as admin: ${email}`);
  } else {
    await User.create({
      name,
      email,
      password,
      role: "admin",
      emailVerified: true,
    });
    console.log(`Created admin account: ${email}`);
  }

  console.log("Admin login uses the standard email/password form followed by the emailed OTP code.");
  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error.message || error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
