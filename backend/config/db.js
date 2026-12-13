
import mongoose from "mongoose";
import { sanitizeMessage } from "../utils/runtimeStatus.js";

const connectDB = async () => {
  try {
    const options = {
      serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 10000,
      retryWrites: true,
    };
    // Pool sizing keeps many LAN clients (customers + drivers + admins) from
    // queueing on the default small pool. Tunable per deployment.
    if (process.env.MONGO_MAX_POOL_SIZE) {
      options.maxPoolSize = Math.max(5, Number(process.env.MONGO_MAX_POOL_SIZE) || 50);
    }
    // TLS is implicit for mongodb+srv (Atlas), but self-hosted clusters must
    // opt in explicitly. A custom CA can be supplied for private CAs.
    if (String(process.env.MONGO_TLS || "").toLowerCase() === "true") {
      options.tls = true;
    }
    if (process.env.MONGO_TLS_CA_FILE) {
      options.tlsCAFile = process.env.MONGO_TLS_CA_FILE;
    }
    const connection = await mongoose.connect(process.env.MONGODB_URI, options);

    console.log(`MongoDB connected: ${connection.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection failed: ${sanitizeMessage(error.message)}`);
    process.exit(1);
  }
};

export default connectDB;
