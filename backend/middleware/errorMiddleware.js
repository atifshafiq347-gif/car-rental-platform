import multer from "multer";
import mongoose from "mongoose";
import { recordError } from "../utils/runtimeStatus.js";

const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal Server Error";

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === "LIMIT_FILE_SIZE") message = "Each image must be 5 MB or smaller.";
    else if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
      message = "Upload no more than 5 images using the 'images' field.";
    } else message = "Invalid image upload.";
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors || {}).map((item) => item.message).join("; ") || "Validation failed.";
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid value for ${err.path}.`;
  } else if (err.code === 11000) {
    statusCode = 409;
    message = "A record with this value already exists.";
  } else if (err.type === "StripeAuthenticationError") {
    statusCode = 503;
    message = "Stripe test mode is not configured correctly. Update STRIPE_SECRET_KEY with a valid sk_test_ key.";
  } else if (err.message === "Only image files are allowed." || err.message === "Only JPEG, PNG, WebP or GIF images are allowed.") {
    statusCode = 400;
  }

  // Never leak database/driver/provider details from unexpected 500s in production.
  if (statusCode >= 500 && process.env.NODE_ENV === "production") {
    message = "Internal Server Error";
  }

  // Keep a redacted ring buffer for the admin dashboard. Never log the raw
  // error object: it can carry connection strings or provider payloads.
  recordError(err, req);
  if (statusCode >= 500) {
    console.error(
      `[${req.method} ${String(req.originalUrl).split("?")[0]}] ${statusCode}: ${String(err.message || err).slice(0, 300)}`
    );
  }

  res.status(statusCode).json({
    status: "ERROR",
    message,
    ...(process.env.NODE_ENV === "development" && statusCode >= 500 ? { stack: err.stack } : {}),
  });
};

export { notFound, errorHandler };
