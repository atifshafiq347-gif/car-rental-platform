
import mongoose from "mongoose";
import { sanitizeMessage } from "../utils/runtimeStatus.js";

const connectDB = async () => {
  try {
    const options = {};
    // Pool sizing keeps many LAN clients (customers + drivers + admins) from
    // queueing on the default small pool. Tunable per deployment.
    if (process.env.MONGO_MAX_POOL_SIZE) {
      options.maxPoolSize = Math.max(5, Number(process.env.MONGO_MAX_POOL_SIZE) || 50);
    }
    if (process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS) {
      options.serverSelectionTimeoutMS = Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 10000;
    }
    const connection = await mongoose.connect(process.env.MONGODB_URI, options);

    console.log(`MongoDB connected: ${connection.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection failed: ${sanitizeMessage(error.message)}`);
    process.exit(1);
  }
};

export default connectDB;
