import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";

import connectDB from "./config/db.js";
import { corsOrigin } from "./config/origins.js";
import { validateEnv } from "./config/validateEnv.js";
import { getIO, initSocket } from "./realtime/socket.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";
import {
  httpsRedirect,
  noStoreApi,
  sanitizeRequest,
  securityHeaders,
} from "./middleware/securityMiddleware.js";
import { globalApiLimiter } from "./middleware/rateLimitMiddleware.js";
import { databaseStatus, recordError, uptimeSeconds } from "./utils/runtimeStatus.js";
import authRoutes from "./routes/authRoutes.js";
import carRoutes from "./routes/carRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import settingRoutes from "./routes/settingRoutes.js";
import supportRoutes from "./routes/supportRoutes.js";
import driverRoutes from "./routes/driverRoutes.js";
import assignmentRoutes from "./routes/assignmentRoutes.js";
import tripRoutes from "./routes/tripRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import savedLocationRoutes from "./routes/savedLocationRoutes.js";
import favouriteRoutes from "./routes/favouriteRoutes.js";
import emergencyRoutes from "./routes/emergencyRoutes.js";
import agreementRoutes from "./routes/agreementRoutes.js";
import { verifySmtpConnection } from "./utils/otp.js";
import { configureWebPush } from "./utils/push.js";
import { handleStripeWebhook } from "./controllers/paymentController.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env from this backend folder, regardless of the terminal's working directory.
const envPath = path.join(__dirname, ".env");
const envResult = dotenv.config({ path: envPath });

if (envResult.error) {
  console.warn(`Could not load .env from ${envPath}: ${envResult.error.message}`);
}

// Fail fast on missing/placeholder secrets before anything is exposed.
validateEnv();

const app = express();

// Behind Cloudflare Tunnel the TCP peer is the local cloudflared process.
// TRUST_PROXY=1 makes req.ip / req.secure use the forwarded client address.
// It stays 0 by default so a direct LAN client cannot spoof X-Forwarded-For.
app.set("trust proxy", Number(process.env.TRUST_PROXY || 0));
app.set("query parser", "simple");
// Escape <, > and & inside JSON strings. The parsed values are unchanged, but
// the payload cannot break out if it is ever embedded in an HTML context.
app.set("json escape", true);
app.disable("x-powered-by");

// Helmet security headers + HSTS (only over HTTPS) + Permissions-Policy.
app.use(securityHeaders);

// Optional HTTPS enforcement for public deployments (FORCE_HTTPS=true).
app.use(httpsRedirect);

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
    maxAge: 600,
  })
);

// Stripe signs the exact raw request body, so this route must be registered
// before the JSON body parser.
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), handleStripeWebhook);

app.use(express.json({ limit: process.env.JSON_BODY_LIMIT || "1mb" }));

// NoSQL/operator injection, prototype pollution, HPP and control characters.
app.use(sanitizeRequest);

// Personal data must never sit in a browser/proxy cache.
app.use(noStoreApi);

// Coarse abuse protection for every API route.
app.use("/api", globalApiLimiter);

app.get("/api/health", (req, res) => {
  const database = databaseStatus();
  const healthy = database.state === "connected";
  res.status(healthy ? 200 : 503).json({
    status: healthy ? "OK" : "DEGRADED",
    host: req.headers.host,
    uptimeSeconds: uptimeSeconds(),
    database: database.state,
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/cars", carRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/settings", settingRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/drivers", driverRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/saved-locations", savedLocationRoutes);
app.use("/api/favourites", favouriteRoutes);
app.use("/api/emergency", emergencyRoutes);
app.use("/api/agreements", agreementRoutes);

// ---------------------------------------------------------------------------
// Centralized hosting: serve the built React app from the same origin as the
// API. One URL (http://<lan-ip>:5000 or the HTTPS tunnel) works on every
// device; the Vite dev server on 5173 is for development only.
// ---------------------------------------------------------------------------
const frontendDist = path.resolve(__dirname, "../frontend/dist");
const indexPath = path.join(frontendDist, "index.html");
if (fs.existsSync(indexPath)) {
  app.use(
    express.static(frontendDist, {
      index: false,
      setHeaders(res, filePath) {
        // Vite asset names are content-hashed and can be cached forever.
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else {
          res.setHeader("Cache-Control", "public, max-age=3600");
        }
      },
    })
  );
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api") || req.path.startsWith("/socket.io")) {
      return next();
    }
    // A missing asset must be a 404, not index.html with a 200.
    if (path.extname(req.path)) return next();
    // React Router fallback: every client route survives a page refresh.
    res.setHeader("Cache-Control", "no-cache");
    return res.sendFile(indexPath);
  });
  console.log("Serving the built frontend from frontend/dist (single-origin mode).");
} else {
  console.warn(
    "frontend/dist is missing: only the API is served. Run `cd frontend && npm run build` or `build-production.bat`."
  );
}

// Keep error-handling middleware after all routes.
app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || "0.0.0.0";

function lanAddresses() {
  const addresses = [];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family === "IPv4" && !entry.internal) addresses.push(entry.address);
    }
  }
  return addresses;
}

function createHttpServer() {
  const keyPath = process.env.SSL_KEY ? path.resolve(__dirname, process.env.SSL_KEY) : null;
  const certPath = process.env.SSL_CERT ? path.resolve(__dirname, process.env.SSL_CERT) : null;
  let result;
  if (keyPath && certPath && fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    const credentials = { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
    console.log("HTTPS enabled with the configured LAN certificate.");
    result = { server: https.createServer(credentials, app), scheme: "https" };
  } else {
    result = { server: http.createServer(app), scheme: "http" };
  }

  // Bound slow/malformed requests. These are request limits, not response
  // limits, so long-lived Socket.IO connections are unaffected.
  result.server.headersTimeout = 20_000;
  result.server.requestTimeout = 30_000;
  result.server.keepAliveTimeout = 5_000;

  return result;
}

let httpServer = null;
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received: shutting down gracefully…`);
  // Never hang forever on a stuck connection.
  const force = setTimeout(() => {
    console.error("Forced shutdown after 10 seconds.");
    process.exit(1);
  }, 10_000);
  force.unref();
  try {
    await new Promise((resolve) => {
      if (!httpServer) return resolve();
      httpServer.close(() => resolve());
      // Stop accepting sockets so httpServer.close() can finish.
      getIO()?.close();
    });
    await mongoose.connection.close(false);
  } catch (error) {
    console.error("Shutdown error:", error.message);
  }
  clearTimeout(force);
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason?.message || reason);
  recordError(reason);
});
process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error.message);
  recordError(error);
  shutdown("uncaughtException");
});

// The Windows process manager cannot deliver SIGTERM to a detached process,
// so stop-server.bat drops this file and the server shuts down gracefully.
const shutdownRequestFile = path.join(__dirname, "..", ".run", "shutdown-request");
setInterval(() => {
  try {
    if (!fs.existsSync(shutdownRequestFile)) return;
    fs.rmSync(shutdownRequestFile, { force: true });
    shutdown("manager request");
  } catch {
    // The run directory may not exist when started outside the manager.
  }
}, 2000).unref();

const startServer = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error(
        `MONGODB_URI is missing. Check that the backend .env file exists at: ${envPath}`
      );
    }

    await connectDB();

    if (configureWebPush()) {
      console.log("Web push (VAPID) enabled for subscribed browsers.");
    } else {
      console.warn("Web push disabled: set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in backend/.env.");
    }

    const smtp = await verifySmtpConnection();
    if (smtp.ok) {
      console.log("Gmail SMTP verified: OTP emails can be delivered.");
    } else {
      console.warn(`Gmail SMTP is not ready: ${smtp.reason}`);
      console.warn("Run `npm run test:email` after fixing backend/.env.");
    }

    const { server, scheme } = createHttpServer();
    httpServer = server;
    await initSocket(server);

    server.listen(PORT, HOST, () => {
      console.log(`Server running on ${scheme}://${HOST}:${PORT} (all interfaces)`);
      console.log(`Local health check: ${scheme}://localhost:${PORT}/api/health`);
      for (const address of lanAddresses()) {
        console.log(`LAN access: ${scheme}://${address}:${PORT}  (open this on other devices)`);
      }
      if (process.env.PUBLIC_URL) {
        console.log(`Public URL: ${process.env.PUBLIC_URL.replace(/\/+$/, "")}`);
      }
      console.log("Realtime: Socket.IO at /socket.io (JWT-authenticated)");
      console.log("Driver endpoints: /api/drivers/*");
      console.log("Assignment endpoints: /api/assignments/*");
      console.log("Trip endpoints: /api/trips/*");
      console.log("Chat endpoints: /api/chat/*");
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();
