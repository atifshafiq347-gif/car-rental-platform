/**
 * Runtime authorization / isolation tests against a throw-away MongoDB database.
 *
 * It seeds four actors (customer, owner, driver, admin) plus a second tenant,
 * starts the real API on a spare port, and verifies that protected endpoints
 * reject the wrong role, cross-tenant ids and revoked/blocked sessions.
 *
 * Usage (from backend/): npm run test:security
 * Requires a reachable MongoDB (MONGODB_URI in .env or the environment).
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

dotenv.config();

const BACKEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEST_DB_NAME = "driveeasy_security_test";
const PORT = 5099;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const baseUri = process.env.MONGODB_URI;
if (!baseUri) {
  console.error("MONGODB_URI is required (backend/.env or environment).");
  process.exit(1);
}
const testUri = baseUri.replace(
  /(mongodb(?:\+srv)?:\/\/[^/]+\/)([^?]*)/,
  `$1${TEST_DB_NAME}`
);
if (!testUri.includes(`/${TEST_DB_NAME}`)) {
  console.error("Could not derive the test database from MONGODB_URI.");
  process.exit(1);
}

const [{ default: User }, { default: Car }, { default: Booking }, { default: DriverProfile }, { default: Trip }, { default: ChatConversation }, { default: generateToken }] =
  await Promise.all([
    import("../models/User.js"),
    import("../models/Car.js"),
    import("../models/Booking.js"),
    import("../models/DriverProfile.js"),
    import("../models/Trip.js"),
    import("../models/ChatConversation.js"),
    import("../utils/generateToken.js"),
  ]);

let passed = 0;
let failed = 0;
const skipped = [];

async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}: ${error.message}`);
  }
}

async function request(pathname, { method = "GET", token, body, origin } = {}) {
  const response = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(origin ? { Origin: origin } : {}),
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

function expectStatus(result, status, label = "") {
  assert.equal(
    result.response.status,
    status,
    `${label} expected ${status}, got ${result.response.status}: ${JSON.stringify(result.data)?.slice(0, 200)}`
  );
}

async function waitForHealth(timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const result = await fetch(`${BASE_URL}/health`);
      if (result.ok) return;
    } catch {
      // server still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("API did not become healthy in time.");
}

const stamp = Date.now();
let server = null;
let serverLog = "";

try {
  await mongoose.connect(testUri);

  const password = "Str0ng-Test-Pass-9!";
  const makeUser = (name, role, extra = {}) =>
    User.create({
      name,
      email: `sec-${name.toLowerCase().replace(/[^a-z0-9]/g, "")}-${stamp}@example.test`,
      phone: "+923001234567",
      password,
      role,
      emailVerified: true,
      ...extra,
    });

  const customerA = await makeUser("Customer A", "user");
  const customerB = await makeUser("Customer B", "user");
  const customerBlocked = await makeUser("Blocked User", "user", { isBlocked: true });
  const customerRevoked = await makeUser("Revoked User", "user");
  const customerLogout = await makeUser("Logout User", "user");
  const ownerA = await makeUser("Owner A", "owner", { ownerApproved: true, ownerApprovalStatus: "approved" });
  const ownerB = await makeUser("Owner B", "owner", { ownerApproved: true, ownerApprovalStatus: "approved" });
  const ownerPending = await makeUser("Owner Pending", "owner", { ownerApproved: false, ownerApprovalStatus: "pending" });
  const driverA = await makeUser("Driver A", "driver");
  const driverB = await makeUser("Driver B", "driver");
  const admin = await makeUser("Admin", "admin");

  await DriverProfile.create([
    {
      user: driverA._id,
      approvalStatus: "approved",
      isOnline: true,
      availability: "available",
      serviceAreas: ["Lahore"],
      currentLocation: { lat: 31.52, lng: 74.35, address: "Lahore" },
    },
    {
      user: driverB._id,
      approvalStatus: "approved",
      isOnline: true,
      availability: "busy",
      serviceAreas: ["Karachi"],
      currentLocation: { lat: 24.86, lng: 67.0, address: "Karachi" },
    },
  ]);

  const carA = await Car.create({
    owner: ownerA._id,
    brand: "Toyota",
    model: "Corolla",
    year: 2021,
    category: "Sedan",
    location: "Lahore",
    pricePerDay: 50,
    status: "approved",
  });
  const carB = await Car.create({
    owner: ownerB._id,
    brand: "Honda",
    model: "Civic",
    year: 2022,
    category: "Sedan",
    location: "Karachi",
    pricePerDay: 60,
    status: "approved",
  });

  const bookingA = await Booking.create({
    car: carA._id,
    user: customerA._id,
    owner: ownerA._id,
    startDate: new Date(Date.now() + 86400000),
    endDate: new Date(Date.now() + 3 * 86400000),
    totalDays: 2,
    totalPrice: 100,
  });
  const bookingB = await Booking.create({
    car: carB._id,
    user: customerB._id,
    owner: ownerB._id,
    startDate: new Date(Date.now() + 86400000),
    endDate: new Date(Date.now() + 3 * 86400000),
    totalDays: 2,
    totalPrice: 120,
    bookingType: "with_driver",
    driver: driverB._id,
  });

  const tripB = await Trip.create({
    booking: bookingB._id,
    car: carB._id,
    owner: ownerB._id,
    customer: customerB._id,
    driver: driverB._id,
    status: "accepted",
    pickupCode: "123456",
  });

  await ChatConversation.create({
    booking: bookingB._id,
    customer: customerB._id,
    driver: driverB._id,
    participants: [customerB._id, driverB._id],
    lastMessagePreview: "private-preview",
  });

  const tokens = {
    customerA: generateToken(customerA),
    customerB: generateToken(customerB),
    blocked: generateToken(customerBlocked),
    ownerA: generateToken(ownerA),
    ownerPending: generateToken(ownerPending),
    driverA: generateToken(driverA),
    admin: generateToken(admin),
    revoked: generateToken(customerRevoked),
    logout: generateToken(customerLogout),
    forged: jwt.sign(
      { id: String(customerA._id), tv: 0 },
      "definitely-the-wrong-secret",
      { expiresIn: "1h", issuer: "driveeasy-api", audience: "driveeasy-app" }
    ),
  };
  await User.updateOne({ _id: customerRevoked._id }, { $inc: { tokenVersion: 1 } });

  server = spawn(process.execPath, ["server.js"], {
    cwd: BACKEND_DIR,
    env: {
      ...process.env,
      PORT: String(PORT),
      MONGODB_URI: testUri,
      NODE_ENV: "test",
      RATE_LIMIT_MAX: "120",
      AUTH_RATE_LIMIT_MAX: "500",
      ALLOW_LAN_ORIGINS: "false",
      TRUST_PROXY: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  server.stdout.on("data", (chunk) => {
    serverLog += chunk.toString();
  });
  server.stderr.on("data", (chunk) => {
    serverLog += chunk.toString();
  });

  await waitForHealth();

  await check("anonymous request to /auth/me is rejected", async () => {
    expectStatus(await request("/auth/me"), 401);
  });

  await check("customer cannot access admin APIs", async () => {
    expectStatus(await request("/admin/dashboard", { token: tokens.customerA }), 403);
  });

  await check("owner cannot access admin APIs", async () => {
    expectStatus(await request("/admin/users", { token: tokens.ownerA }), 403);
  });

  await check("driver cannot access admin APIs", async () => {
    expectStatus(await request("/admin/users", { token: tokens.driverA }), 403);
  });

  await check("admin can access admin APIs", async () => {
    expectStatus(await request("/admin/dashboard", { token: tokens.admin }), 200);
  });

  await check("blocked account is rejected", async () => {
    expectStatus(await request("/auth/me", { token: tokens.blocked }), 403);
  });

  await check("revoked token is rejected (tokenVersion)", async () => {
    const result = await request("/auth/me", { token: tokens.revoked });
    expectStatus(result, 401);
    assert.equal(result.data?.code, "SESSION_REVOKED");
  });

  await check("logout revokes the current token server-side", async () => {
    expectStatus(await request("/auth/logout", { method: "POST", token: tokens.logout }), 200);
    const result = await request("/auth/me", { token: tokens.logout });
    expectStatus(result, 401);
    assert.equal(result.data?.code, "SESSION_REVOKED");
  });

  await check("token signed with a foreign secret is rejected", async () => {
    expectStatus(await request("/auth/me", { token: tokens.forged }), 401);
  });

  await check("owner sees only their own bookings", async () => {
    const result = await request("/bookings/owner-bookings", { token: tokens.ownerA });
    expectStatus(result, 200);
    const ids = (result.data?.bookings || []).map((booking) => String(booking._id));
    assert.deepEqual(ids, [String(bookingA._id)]);
  });

  await check("pending owner cannot read owner bookings or assign drivers", async () => {
    expectStatus(await request("/bookings/owner-bookings", { token: tokens.ownerPending }), 403);
    expectStatus(await request("/assignments/drivers/available", { token: tokens.ownerPending }), 403);
  });

  await check("driver cannot update another driver's trip", async () => {
    const result = await request(`/drivers/trips/${tripB._id}/status`, {
      method: "PATCH",
      token: tokens.driverA,
      body: { status: "in_progress" },
    });
    expectStatus(result, 404);
  });

  await check("customer cannot update another customer's booking", async () => {
    const result = await request(`/bookings/${bookingB._id}/status`, {
      method: "PUT",
      token: tokens.customerA,
      body: { status: "cancelled" },
    });
    expectStatus(result, 403);
  });

  await check("non-participant cannot read a chat thread", async () => {
    expectStatus(await request(`/chat/booking/${bookingB._id}`, { token: tokens.customerA }), 403);
  });

  await check("owner conversation list does not expose customer-driver chats", async () => {
    const result = await request("/chat/conversations", { token: tokens.ownerA });
    expectStatus(result, 200);
    const ids = (result.data?.conversations || []).map((conversation) => String(conversation.booking?._id || conversation.booking));
    assert.equal(ids.includes(String(bookingB._id)), false);
  });

  await check("owner cannot read another booking's driver profile", async () => {
    expectStatus(await request(`/drivers/booking/${bookingB._id}`, { token: tokens.driverA }), 403);
  });

  await check("owner cannot approve drivers/owners", async () => {
    expectStatus(
      await request(`/admin/owners/${ownerA._id}/approve`, { method: "PATCH", token: tokens.ownerA }),
      403
    );
  });

  await check("owner sees assignable drivers without private phone/location", async () => {
    const ownerResult = await request("/assignments/drivers/available", { token: tokens.ownerA });
    expectStatus(ownerResult, 200);
    const ownerDriver = (ownerResult.data?.drivers || []).find((driver) => String(driver._id) === String(driverA._id));
    assert.ok(ownerDriver, "driver A should be assignable");
    assert.equal(ownerDriver.phone, undefined);
    assert.equal(ownerDriver.currentLocation, undefined);

    const adminResult = await request("/assignments/drivers/available", { token: tokens.admin });
    expectStatus(adminResult, 200);
    const adminDriver = (adminResult.data?.drivers || []).find((driver) => String(driver._id) === String(driverA._id));
    assert.ok(adminDriver?.phone);
  });

  await check("SOS cannot be attached to another user's booking", async () => {
    const result = await request("/emergency", {
      method: "POST",
      token: tokens.customerA,
      body: { bookingId: String(bookingB._id), lat: 31.5, lng: 74.3 },
    });
    expectStatus(result, 403);
  });

  await check("push subscription cannot be re-bound to another account", async () => {
    const config = await request("/notifications/push/config", { token: tokens.customerA });
    if (!config.data?.enabled) {
      skipped.push("push subscription binding (VAPID not configured)");
      return;
    }
    const subscription = {
      endpoint: `https://push.example.test/${stamp}`,
      keys: { p256dh: "p".repeat(40), auth: "a".repeat(20) },
    };
    expectStatus(
      await request("/notifications/push/subscribe", { method: "POST", token: tokens.customerA, body: { subscription } }),
      201
    );
    expectStatus(
      await request("/notifications/push/subscribe", { method: "POST", token: tokens.customerB, body: { subscription } }),
      409
    );
  });

  await check("security headers are present over HTTP (no HSTS)", async () => {
    const response = await fetch(`${BASE_URL}/health`);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.match(response.headers.get("content-security-policy") || "", /default-src 'self'/);
    assert.equal(response.headers.get("strict-transport-security"), null);
    assert.equal(response.headers.get("cache-control"), "no-store");
  });

  await check("CORS only reflects trusted origins", async () => {
    const evil = await fetch(`${BASE_URL}/health`, { headers: { Origin: "https://evil.example" } });
    assert.equal(evil.headers.get("access-control-allow-origin"), null);

    const allowedOrigin = process.env.CLIENT_URL;
    if (allowedOrigin) {
      const allowed = await fetch(`${BASE_URL}/health`, { headers: { Origin: allowedOrigin } });
      assert.equal(allowed.headers.get("access-control-allow-origin"), allowedOrigin);
    }
  });

  await check("global rate limiting returns 429", async () => {
    let saw429 = false;
    for (let index = 0; index < 160 && !saw429; index += 1) {
      const response = await fetch(`${BASE_URL}/cars?limit=1`);
      if (response.status === 429) saw429 = true;
    }
    assert.equal(saw429, true, "expected the global limiter to trigger");
  });
} catch (error) {
  failed += 1;
  console.error(`FAIL setup: ${error.message}`);
  if (serverLog) console.error(serverLog.slice(-1500));
} finally {
  if (server) {
    server.kill();
    await Promise.race([once(server, "exit"), new Promise((resolve) => setTimeout(resolve, 5000))]);
  }
  if (mongoose.connection.name === TEST_DB_NAME) {
    await mongoose.connection.dropDatabase().catch(() => {});
  }
  await mongoose.disconnect().catch(() => {});
}

for (const note of skipped) console.log(`SKIP ${note}`);
console.log(`\n${passed} passed, ${failed} failed, ${skipped.length} skipped`);
if (failed) process.exit(1);
