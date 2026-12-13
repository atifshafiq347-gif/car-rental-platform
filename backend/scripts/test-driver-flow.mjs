/**
 * End-to-end backend test for the driver/ride system.
 *
 * It creates isolated test users, exercises the real HTTP API (approval,
 * assignment, accept, pickup verification, trip completion, chat, earnings,
 * rating, SOS, saved locations, favourites, agreement), then removes every
 * record it created.
 *
 * Usage (backend must be running): node scripts/test-driver-flow.mjs
 */
import "dotenv/config";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { io as createSocketClient } from "socket.io-client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const { default: User } = await import("../models/User.js");
const { default: DriverProfile } = await import("../models/DriverProfile.js");
const { default: Car } = await import("../models/Car.js");
const { default: Booking } = await import("../models/Booking.js");
const { default: DriverAssignment } = await import("../models/DriverAssignment.js");
const { default: Trip } = await import("../models/Trip.js");
const { default: ChatConversation } = await import("../models/ChatConversation.js");
const { default: ChatMessage } = await import("../models/ChatMessage.js");
const { default: DriverReview } = await import("../models/DriverReview.js");
const { default: EmergencyAlert } = await import("../models/EmergencyAlert.js");
const { default: SavedLocation } = await import("../models/SavedLocation.js");
const { default: FavouriteCar } = await import("../models/FavouriteCar.js");
const { default: RentalAgreement } = await import("../models/RentalAgreement.js");
const { default: Notification } = await import("../models/Notification.js");const { default: LocationUpdate } = await import("../models/LocationUpdate.js");
const { default: SupportMessage } = await import("../models/SupportMessage.js");
const { default: PushSubscription } = await import("../models/PushSubscription.js");

const BASE = (process.env.API_BASE_URL || "http://127.0.0.1:5000/api").replace(/\/$/, "");
const SOCKET_ORIGIN = BASE.replace(/\/api$/, "");
const stamp = Date.now();
const created = { users: [], carIds: [], bookingIds: [], driverProfileIds: [] };
const openSockets = [];
let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ""}`);
    process.exitCode = 1;
  }
}

async function request(urlPath, { method = "GET", token, body } = {}) {
  const response = await fetch(`${BASE}${urlPath}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

const sign = (user) =>
  jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: "2h" });

function connectSocket(token) {
  return new Promise((resolve, reject) => {
    const socket = createSocketClient(SOCKET_ORIGIN, {
      auth: token ? { token } : {},
      transports: ["websocket"],
      reconnection: false,
      timeout: 6000,
    });
    openSockets.push(socket);
    const timer = setTimeout(() => reject(new Error("Socket connect timeout")), 7000);
    socket.on("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.on("connect_error", (error) => {
      clearTimeout(timer);
      reject(new Error(error.message));
    });
  });
}

function emitAck(socket, event, payload, timeout = 6000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${event} acknowledgement timeout`)), timeout);
    socket.emit(event, payload, (response) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

function waitForEvent(socket, event, predicate = () => true, timeout = 6000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeout);
    const handler = (payload) => {
      if (!predicate(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    };
    socket.on(event, handler);
  });
}

async function main() {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET missing from backend/.env");
  await mongoose.connect(process.env.MONGODB_URI);

  const password = "Testpass123!";
  const [admin, owner, customer, driver] = await Promise.all([
    User.create({ name: "Flow Admin", email: `flow-admin-${stamp}@test.local`, password, role: "admin" }),
    User.create({ name: "Flow Owner", email: `flow-owner-${stamp}@test.local`, password, role: "owner", ownerApproved: true, ownerApprovalStatus: "approved" }),
    User.create({ name: "Flow Customer", email: `flow-customer-${stamp}@test.local`, password, role: "user", phone: "+10000000001" }),
    User.create({ name: "Flow Driver", email: `flow-driver-${stamp}@test.local`, password, role: "driver", phone: "+10000000002" }),
  ]);
  created.users.push(admin, owner, customer, driver);

  const profile = await DriverProfile.create({
    user: driver._id,
    licenseNumber: `LIC-${stamp}`,
    experienceYears: 4,
    approvalStatus: "pending",
  });
  created.driverProfileIds.push(profile._id);

  const car = await Car.create({
    owner: owner._id,
    brand: "Testmobile",
    model: `Flow ${stamp}`,
    year: 2024,
    category: "Sedan",
    location: "Test City",
    pricePerDay: 50,
    status: "approved",
    isAvailable: true,
    images: [],
  });
  created.carIds.push(car._id);

  const booking = await Booking.create({
    car: car._id,
    user: customer._id,
    owner: owner._id,
    startDate: new Date(Date.now() + 86400000),
    endDate: new Date(Date.now() + 3 * 86400000),
    pickupLocation: "Test Pickup Point",
    dropoffLocation: "Test Destination",
    pickupPoint: { address: "Test Pickup Point", lat: 31.52, lng: 74.35 },
    destinationPoint: { address: "Test Destination", lat: 31.58, lng: 74.42 },
    selfDrive: false,
    bookingType: "with_driver",
    driverFee: 30,
    totalDays: 2,
    totalPrice: 130,
    status: "confirmed",
    paymentStatus: "paid",
  });
  created.bookingIds.push(booking._id);

  const adminToken = sign(admin);
  const ownerToken = sign(owner);
  const customerToken = sign(customer);
  const driverToken = sign(driver);

  // --- Driver approval ---
  const list = await request("/admin/drivers?status=pending", { token: adminToken });
  check("Admin lists pending drivers", list.status === 200 && list.data?.drivers?.some((d) => String(d.user._id) === String(driver._id)), JSON.stringify(list.data));

  const approve = await request(`/admin/drivers/${driver._id}/approve`, { method: "PATCH", token: adminToken });
  check("Admin approves driver", approve.status === 200 && approve.data?.profile?.approvalStatus === "approved", JSON.stringify(approve.data));

  const rejectOthers = await request(`/admin/drivers/${driver._id}/approve`, { method: "PATCH", token: customerToken });
  check("Customer cannot approve drivers", rejectOthers.status === 403);

  const goOnline = await request("/drivers/me/availability", { method: "PATCH", token: driverToken, body: { isOnline: true } });
  check("Approved driver goes online", goOnline.status === 200 && goOnline.data?.availability === "available", JSON.stringify(goOnline.data));

  // --- Assignment ---
  const available = await request("/assignments/drivers/available", { token: ownerToken });
  check("Owner sees available drivers", available.status === 200 && available.data?.drivers?.some((d) => String(d._id) === String(driver._id)), JSON.stringify(available.data));

  // --- With-driver booking creation through the real API ---
  const rideStart = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  const rideEnd = new Date(Date.now() + 12 * 86400000).toISOString().slice(0, 10);
  const estimate = await request("/bookings/estimate", {
    method: "POST",
    token: customerToken,
    body: { carId: car._id, startDate: rideStart, endDate: rideEnd, bookingType: "with_driver" },
  });
  check("With-driver estimate includes a driver fee", estimate.status === 200 && estimate.data?.quote?.driverFee > 0, JSON.stringify(estimate.data));

  const selfEstimate = await request("/bookings/estimate", {
    method: "POST",
    token: customerToken,
    body: { carId: car._id, startDate: rideStart, endDate: rideEnd, bookingType: "self_drive" },
  });
  check("Self-drive estimate keeps a zero driver fee", selfEstimate.status === 200 && selfEstimate.data?.quote?.driverFee === 0, JSON.stringify(selfEstimate.data));

  const rideBooking = await request("/bookings", {
    method: "POST",
    token: customerToken,
    body: {
      carId: car._id,
      startDate: rideStart,
      endDate: rideEnd,
      pickupLocation: "API Pickup",
      dropoffLocation: "API Destination",
      pickupPoint: { address: "API Pickup", lat: 31.5, lng: 74.3 },
      destinationPoint: { address: "API Destination", lat: 31.6, lng: 74.4 },
      bookingType: "with_driver",
    },
  });
  check("With-driver booking is created", rideBooking.status === 201 && rideBooking.data?.booking?.driverFee > 0, JSON.stringify(rideBooking.data));
  if (rideBooking.data?.booking?._id) created.bookingIds.push(rideBooking.data.booking._id);

  const assignmentRes = await request("/assignments", { method: "POST", token: adminToken, body: { bookingId: booking._id, driverId: driver._id, note: "Flow test" } });
  check("Admin offers assignment", assignmentRes.status === 201, JSON.stringify(assignmentRes.data));
  const assignmentId = assignmentRes.data?.assignment?._id;

  const duplicate = await request("/assignments", { method: "POST", token: adminToken, body: { bookingId: booking._id, driverId: driver._id } });
  check("Double assignment is rejected", duplicate.status === 409, JSON.stringify(duplicate.data));

  const driverAssignments = await request("/drivers/assignments", { token: driverToken });
  check("Driver sees offered assignment", driverAssignments.status === 200 && driverAssignments.data?.assignments?.some((a) => String(a._id) === String(assignmentId)), JSON.stringify(driverAssignments.data));

  const customerAccept = await request(`/drivers/assignments/${assignmentId}/accept`, { method: "POST", token: customerToken });
  check("Customer cannot accept an assignment", customerAccept.status === 403);

  const accept = await request(`/drivers/assignments/${assignmentId}/accept`, { method: "POST", token: driverToken });
  check("Driver accepts assignment", accept.status === 200 && accept.data?.trip?.status === "accepted", JSON.stringify(accept.data));
  const tripId = accept.data?.trip?._id;

  const doubleAccept = await request(`/drivers/assignments/${assignmentId}/accept`, { method: "POST", token: driverToken });
  check("Assignment cannot be accepted twice", doubleAccept.status === 409);

  // --- Active trip & pickup verification ---
  const customerTrip = await request(`/trips/booking/${booking._id}`, { token: customerToken });
  check("Customer sees active trip", customerTrip.status === 200 && String(customerTrip.data?.trip?._id) === String(tripId), JSON.stringify(customerTrip.data));
  check("Customer sees pickup code", /^\d{6}$/.test(String(customerTrip.data?.trip?.pickupCode || "")));
  const pickupCode = customerTrip.data?.trip?.pickupCode;

  const driverTrip = await request(`/trips/booking/${booking._id}`, { token: driverToken });
  check("Driver does not see pickup code", driverTrip.status === 200 && driverTrip.data?.trip?.pickupCode === undefined);

  const otherCustomer = await User.create({ name: "Other Customer", email: `flow-other-${stamp}@test.local`, password, role: "user" });
  created.users.push(otherCustomer);
  const forbiddenTrip = await request(`/trips/booking/${booking._id}`, { token: sign(otherCustomer) });
  check("Other customer cannot view trip", forbiddenTrip.status === 403);

  // --- Socket.IO realtime: JWT auth, private rooms, chat, GPS, rate limits ---
  const customerSocket = await connectSocket(customerToken);
  const driverSocket = await connectSocket(driverToken);
  check("Customer socket connects with JWT", customerSocket.connected);
  check("Driver socket connects with JWT", driverSocket.connected);

  let anonymousRejected = false;
  try {
    await connectSocket(null);
  } catch {
    anonymousRejected = true;
  }
  check("Anonymous socket is rejected", anonymousRejected);

  const customerJoin = await emitAck(customerSocket, "booking:join", { bookingId: booking._id });
  check("Customer joins booking room", customerJoin.ok === true && customerJoin.viewerRole === "customer", JSON.stringify(customerJoin));
  const driverJoin = await emitAck(driverSocket, "booking:join", { bookingId: booking._id });
  check("Driver joins booking room", driverJoin.ok === true && driverJoin.viewerRole === "driver", JSON.stringify(driverJoin));

  const outsiderSocket = await connectSocket(sign(otherCustomer));
  const outsiderJoin = await emitAck(outsiderSocket, "booking:join", { bookingId: booking._id });
  check("Outsider cannot join booking room", outsiderJoin.ok === false && outsiderJoin.error === "FORBIDDEN", JSON.stringify(outsiderJoin));

  const chatArrived = waitForEvent(driverSocket, "chat:message", (message) => message.bookingId === String(booking._id));
  const socketSend = await emitAck(customerSocket, "chat:send", {
    bookingId: booking._id,
    body: "Socket hello",
    clientId: "socket-test-1",
  });
  check("Socket chat send is acknowledged", socketSend.ok === true, JSON.stringify(socketSend));
  const chatMessage = await chatArrived;
  check("Driver receives socket chat instantly", chatMessage.body === "Socket hello" && chatMessage.clientId === "socket-test-1");

  const locationArrived = waitForEvent(customerSocket, "location:update", (payload) => payload.bookingId === String(booking._id));
  const locationAck = await emitAck(driverSocket, "location:update", {
    bookingId: booking._id,
    lat: 31.53,
    lng: 74.36,
    heading: 90,
    speed: 25,
    accuracy: 8,
  });
  check("Driver location update is acknowledged", locationAck.ok === true, JSON.stringify(locationAck));
  const liveLocation = await locationArrived;
  check("Customer receives live driver GPS", liveLocation.lat === 31.53 && liveLocation.lng === 74.36);

  const rateLimited = await emitAck(driverSocket, "location:update", { bookingId: booking._id, lat: 31.54, lng: 74.37 });
  check("Location updates are rate limited", rateLimited.ok === false && rateLimited.error === "RATE_LIMITED", JSON.stringify(rateLimited));

  const customerCannotShare = await emitAck(customerSocket, "location:update", { bookingId: booking._id, lat: 31.5, lng: 74.3 });
  check("Customer cannot push driver GPS", customerCannotShare.ok === false && customerCannotShare.error === "DRIVER_ONLY");

  for (const socket of [customerSocket, driverSocket, outsiderSocket]) socket.disconnect();

  const wrongCode = await request(`/drivers/trips/${tripId}/verify-pickup`, { method: "POST", token: driverToken, body: { code: "000000" } });
  check("Wrong pickup code is rejected", wrongCode.status === 400);
  const goodCode = await request(`/drivers/trips/${tripId}/verify-pickup`, { method: "POST", token: driverToken, body: { code: pickupCode } });
  check("Correct pickup code verifies", goodCode.status === 200, JSON.stringify(goodCode.data));

  const skip = await request(`/drivers/trips/${tripId}/status`, { method: "PATCH", token: driverToken, body: { status: "completed" } });
  check("Invalid trip transition is rejected", skip.status === 400);

  for (const status of ["arriving", "in_progress", "completed"]) {
    const res = await request(`/drivers/trips/${tripId}/status`, { method: "PATCH", token: driverToken, body: { status } });
    check(`Driver moves trip to ${status}`, res.status === 200, JSON.stringify(res.data));
  }

  const completedBooking = await Booking.findById(booking._id);
  check("Booking completed after trip", completedBooking.status === "completed");

  const earnings = await request("/drivers/earnings", { token: driverToken });
  check("Driver earnings recorded", earnings.status === 200 && earnings.data?.earnings?.trips >= 1 && earnings.data.earnings.total > 0, JSON.stringify(earnings.data));

  // --- Chat ---
  const conversation = await request(`/chat/booking/${booking._id}`, { token: customerToken });
  check("Customer opens booking chat", conversation.status === 200 && conversation.data?.conversation?.viewerRole === "customer", JSON.stringify(conversation.data));

  const send = await request(`/chat/booking/${booking._id}/messages`, { method: "POST", token: customerToken, body: { body: "I am waiting at the pickup point." } });
  check("Customer sends chat message", send.status === 201);

  const driverChat = await request(`/chat/booking/${booking._id}`, { token: driverToken });
  check("Driver reads chat history", driverChat.status === 200 && driverChat.data?.messages?.some((m) => m.body.includes("pickup point")), JSON.stringify(driverChat.data));

  const intruder = await request(`/chat/booking/${booking._id}`, { token: sign(otherCustomer) });
  check("Outsider cannot read chat", intruder.status === 403);

  // --- Rating ---
  const review = await request("/drivers/reviews", { method: "POST", token: customerToken, body: { bookingId: booking._id, rating: 5, comment: "Excellent driver" } });
  check("Customer rates driver", review.status === 201, JSON.stringify(review.data));
  const duplicateReview = await request("/drivers/reviews", { method: "POST", token: customerToken, body: { bookingId: booking._id, rating: 4 } });
  check("Duplicate driver rating rejected", duplicateReview.status === 409);

  const driverReviews = await request("/drivers/reviews", { token: driverToken });
  check("Driver sees rating", driverReviews.status === 200 && driverReviews.data?.summary?.ratingCount === 1);

  // --- SOS, saved locations, favourites, agreement ---
  const sos = await request("/emergency", { method: "POST", token: customerToken, body: { bookingId: booking._id, message: "Test SOS", lat: 31.52, lng: 74.35 } });
  check("Customer triggers SOS", sos.status === 201, JSON.stringify(sos.data));
  const adminAlerts = await request("/emergency", { token: adminToken });
  check("Admin sees SOS alert", adminAlerts.status === 200 && adminAlerts.data?.alerts?.some((a) => String(a._id) === String(sos.data?.alert?._id)));
  const ackAlert = await request(`/emergency/${sos.data.alert._id}`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "acknowledged", adminNotes: "Flow test acknowledged" },
  });
  check("Admin acknowledges SOS", ackAlert.status === 200 && ackAlert.data?.alert?.status === "acknowledged", JSON.stringify(ackAlert.data));
  const resolveAlert = await request(`/emergency/${sos.data.alert._id}`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "resolved" },
  });
  check("Admin resolves SOS", resolveAlert.status === 200 && resolveAlert.data?.alert?.status === "resolved");

  const saved = await request("/saved-locations", { method: "POST", token: customerToken, body: { label: "Home", address: "Test Home", lat: 31.5, lng: 74.3 } });
  check("Customer saves location", saved.status === 201);
  const savedList = await request("/saved-locations", { token: customerToken });
  check("Saved locations listed", savedList.status === 200 && savedList.data?.locations?.length >= 1);
  const removeSaved = await request(`/saved-locations/${saved.data.location._id}`, { method: "DELETE", token: customerToken });
  check("Saved location can be removed", removeSaved.status === 200);

  const fav = await request(`/favourites/${car._id}`, { method: "POST", token: customerToken });
  check("Customer favourites a car", fav.status === 201);
  const favList = await request("/favourites", { token: customerToken });
  check("Favourites listed", favList.status === 200 && favList.data?.favourites?.length >= 1);
  const removeFav = await request(`/favourites/${car._id}`, { method: "DELETE", token: customerToken });
  check("Favourite can be removed", removeFav.status === 200);

  const agreement = await request(`/agreements/${booking._id}`, { method: "POST", token: customerToken, body: { signerName: "Flow Customer", acceptedTerms: true } });
  check("Customer signs rental agreement", agreement.status === 201, JSON.stringify(agreement.data));

  const supportEmail = `support-${stamp}@test.local`;
  const ticket = await request("/support", {
    method: "POST",
    body: { name: "Flow Support", email: supportEmail, subject: "Flow test", message: "This is a flow test support message with enough characters." },
  });
  check("Support ticket created", ticket.status === 201, JSON.stringify(ticket.data));
  const ticketUpdate = await request(`/support/${ticket.data.ticket.id}`, { method: "PATCH", token: adminToken, body: { status: "resolved" } });
  check("Admin resolves support ticket", ticketUpdate.status === 200 && ticketUpdate.data?.ticket?.status === "resolved");
  await SupportMessage.deleteMany({ email: supportEmail });

  // --- Web push subscription lifecycle ---
  const pushConfig = await request("/notifications/push/config", { token: customerToken });
  check("Push config endpoint responds", pushConfig.status === 200 && typeof pushConfig.data?.enabled === "boolean", JSON.stringify(pushConfig.data));
  if (pushConfig.data?.enabled) {
    const badSubscription = await request("/notifications/push/subscribe", {
      method: "POST",
      token: customerToken,
      body: { subscription: { endpoint: "not-a-url", keys: { p256dh: "x", auth: "y" } } },
    });
    check("Invalid push subscription rejected", badSubscription.status === 400);

    const pushEndpoint = `https://push.example.test/${stamp}`;
    const subscribe = await request("/notifications/push/subscribe", {
      method: "POST",
      token: customerToken,
      body: {
        subscription: {
          endpoint: pushEndpoint,
          keys: { p256dh: "test-p256dh-key", auth: "test-auth-secret" },
        },
      },
    });
    check("Push subscription stored", subscribe.status === 201, JSON.stringify(subscribe.data));
    const unsubscribe = await request("/notifications/push/subscribe", {
      method: "DELETE",
      token: customerToken,
      body: { endpoint: pushEndpoint },
    });
    check("Push subscription removed", unsubscribe.status === 200);
  } else {
    console.log("SKIP push subscription checks: VAPID keys are not configured.");
  }

  // --- Admin analytics / live trips access control ---
  const analytics = await request("/admin/drivers/analytics", { token: adminToken });
  check("Admin driver analytics responds", analytics.status === 200 && analytics.data?.analytics?.totalDrivers >= 1, JSON.stringify(analytics.data));
  const liveDenied = await request("/admin/live-trips", { token: driverToken });
  check("Driver cannot access admin live trips", liveDenied.status === 403);

  // --- Socket.IO auth smoke test (unauthenticated must fail) ---
  const socketCheck = await fetch(`${BASE.replace(/\/api$/, "")}/socket.io/?EIO=4&transport=polling`);
  check("Socket endpoint responds", socketCheck.status === 200 || socketCheck.status === 400);

  console.log(`\n${passed} passed, ${failed} failed`);
}

try {
  await main();
} finally {
  for (const socket of openSockets) {
    try {
      socket.disconnect();
    } catch {
      // Already disconnected.
    }
  }
  try {
    const userIds = created.users.map((user) => user._id);
    await Promise.all([
      User.deleteMany({ _id: { $in: userIds } }),
      DriverProfile.deleteMany({ user: { $in: userIds } }),
      Car.deleteMany({ _id: { $in: created.carIds } }),
      Booking.deleteMany({ _id: { $in: created.bookingIds } }),
      DriverAssignment.deleteMany({ booking: { $in: created.bookingIds } }),
      Trip.deleteMany({ booking: { $in: created.bookingIds } }),
      ChatConversation.deleteMany({ booking: { $in: created.bookingIds } }),
      ChatMessage.deleteMany({ booking: { $in: created.bookingIds } }),
      DriverReview.deleteMany({ booking: { $in: created.bookingIds } }),
      EmergencyAlert.deleteMany({ user: { $in: userIds } }),
      SavedLocation.deleteMany({ user: { $in: userIds } }),
      FavouriteCar.deleteMany({ user: { $in: userIds } }),
      RentalAgreement.deleteMany({ booking: { $in: created.bookingIds } }),
      Notification.deleteMany({ recipient: { $in: userIds } }),
      LocationUpdate.deleteMany({ booking: { $in: created.bookingIds } }),
      PushSubscription.deleteMany({ endpoint: { $regex: String(stamp) } }),
    ]);
    console.log("Test data cleaned up.");
  } catch (cleanupError) {
    console.error("Cleanup failed:", cleanupError.message);
  }
  await mongoose.disconnect();
  process.exit(process.exitCode || 0);
}
