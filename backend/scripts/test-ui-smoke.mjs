/**
 * Browser smoke test for the four dashboards and key customer routes.
 *
 * Uses the locally installed Microsoft Edge through playwright-core (no
 * browser download). Creates temporary users, then removes them.
 *
 * Prereqs: backend running on :5000 with a fresh `frontend/dist` build.
 * Usage (backend/): node scripts/test-ui-smoke.mjs
 */
import "dotenv/config";
import path from "node:path";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { chromium } from "playwright-core";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const { default: User } = await import("../models/User.js");
const { default: DriverProfile } = await import("../models/DriverProfile.js");
const { default: Car } = await import("../models/Car.js");
const { default: Booking } = await import("../models/Booking.js");

const BASE = process.env.APP_BASE_URL || "http://127.0.0.1:5000";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const stamp = Date.now();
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

const sign = (user) =>
  jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: "2h" });

const asUser = (user) => ({
  token: sign(user),
  user: {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar || "",
    phone: user.phone || "",
  },
});

async function visit(context, route, expectedText, label) {
  const page = await context.newPage();
  const pageErrors = [];
  const failedRequests = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("requestfailed", (request) => {
    if (request.url().includes("/api/")) failedRequests.push(`${request.url()} (${request.failure()?.errorText})`);
  });
  try {
    await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForSelector("#root > *", { timeout: 25000 });
    if (expectedText) {
      await page.getByText(expectedText, { exact: false }).first().waitFor({ timeout: 25000 });
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    const problems = [...pageErrors, ...failedRequests];
    check(`${label} renders "${expectedText || route}"`, problems.length === 0, problems.join(" | "));
    check(`${label} has no horizontal overflow`, overflow <= 2, `${overflow}px past the viewport`);
  } catch (error) {
    const detail = [error.message.split("\n")[0], ...pageErrors, ...failedRequests].join(" | ");
    check(`${label} renders "${expectedText || route}"`, false, detail);
  } finally {
    await page.close();
  }
}

async function main() {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET missing from backend/.env");
  await mongoose.connect(process.env.MONGODB_URI);
  const password = "Testpass123!";
  const [admin, owner, customer, driver] = await Promise.all([
    User.create({ name: "UI Admin", email: `ui-admin-${stamp}@test.local`, password, role: "admin" }),
    User.create({ name: "UI Owner", email: `ui-owner-${stamp}@test.local`, password, role: "owner", ownerApproved: true, ownerApprovalStatus: "approved" }),
    User.create({ name: "UI Customer", email: `ui-customer-${stamp}@test.local`, password, role: "user" }),
    User.create({ name: "UI Driver", email: `ui-driver-${stamp}@test.local`, password, role: "driver" }),
  ]);
  const users = [admin, owner, customer, driver];
  const profile = await DriverProfile.create({
    user: driver._id,
    licenseNumber: `UI-${stamp}`,
    approvalStatus: "approved",
    isOnline: false,
    availability: "offline",
    experienceYears: 3,
  });
  const car = await Car.create({
    owner: owner._id,
    brand: "UI Test",
    model: "Smoke",
    year: 2024,
    category: "Sedan",
    location: "Test City",
    pricePerDay: 40,
    status: "approved",
    isAvailable: true,
  });
  const booking = await Booking.create({
    car: car._id,
    user: customer._id,
    owner: owner._id,
    startDate: new Date(Date.now() + 86_400_000),
    endDate: new Date(Date.now() + 2 * 86_400_000),
    totalDays: 1,
    totalPrice: 40,
    status: "pending",
    paymentStatus: "unpaid",
  });

  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  try {
    const desktop = { width: 1366, height: 900 };

    // Public routes must render without any session. Info/legal pages are
    // linked from the public footer, so they must never redirect to login.
    const publicContext = await browser.newContext({ viewport: desktop });
    for (const [route, expected, label] of [
      ["/", "Drive something", "Public home"],
      ["/cars", "Find your next", "Public car list"],
      ["/login", "Welcome back", "Public login"],
      ["/register", "Create your account", "Public register"],
      ["/forgot-password", "Forgot your password", "Public password reset"],
      ["/contact", "We're here to", "Public contact"],
      ["/about", "A simpler way to rent", "Public about"],
      ["/safety", "Your safety comes first", "Public safety"],
      ["/privacy", "How we handle your data", "Public privacy"],
      ["/terms", "Terms of using DriveEasy", "Public terms"],
      ["/cookies", "Cookie usage", "Public cookies"],
      ["/admin/login", "Admin sign in", "Public admin login"],
      ["/definitely-not-a-page", "Page not found", "Unknown route"],
    ]) {
      await visit(publicContext, route, expected, label);
    }
    await publicContext.close();

    const sessions = [
      { user: customer, routes: [
        ["/", "Drive something", "Customer home"],
        ["/cars", "Find your next", "Customer car list"],
        ["/active-trip", "No active trip", "Customer active trip"],
        ["/my-bookings", "My bookings", "Customer bookings"],
        ["/profile", "Your profile", "Customer profile"],
        ["/become-a-driver", "Driver application", "Become a driver"],
        [`/cars/${car._id}`, "UI Test", "Customer car detail"],
        [`/booking/${car._id}`, "Booking details", "Customer booking page"],
        [`/bookings/${booking._id}`, "Booking receipt", "Customer booking receipt"],
        [`/payment/${booking._id}`, "Complete your payment", "Customer payment page"],
        [`/cancel-booking/${booking._id}`, "Cancel this booking", "Customer cancel page"],
      ] },
      { user: driver, routes: [
        ["/driver", "Your driving day", "Driver overview"],
        ["/driver/assignments", "My assignments", "Driver assignments"],
        ["/driver/active-trip", "No trip in progress", "Driver active trip"],
        ["/driver/map", "Live map", "Driver live map"],
        ["/driver/messages", "Messages", "Driver messages"],
        ["/driver/earnings", "Earnings", "Driver earnings"],
        ["/driver/trips", "Trip history", "Driver trips"],
        ["/driver/reviews", "Ratings & reviews", "Driver reviews"],
        ["/driver/notifications", "Notifications", "Driver notifications"],
        ["/driver/profile", "Driver profile", "Driver profile"],
        ["/driver/documents", "Documents", "Driver documents"],
        ["/driver/settings", "Settings", "Driver settings"],
      ] },
      { user: admin, routes: [
        ["/admin/dashboard", "Dashboard", "Admin dashboard"],
        ["/admin/drivers", "Driver management", "Admin drivers"],
        ["/admin/assignments", "Driver assignments", "Admin dispatch"],
        ["/admin/live-trips", "Live trip monitoring", "Admin live trips"],
        ["/admin/complaints", "Complaints & emergencies", "Admin complaints"],
        ["/admin/bookings", "Bookings", "Admin bookings"],
        ["/admin/users", "Users", "Admin users"],
        ["/admin/owners", "Owners", "Admin owners"],
        ["/admin/cars", "Car listings", "Admin cars"],
        ["/admin/reviews", "Reviews", "Admin reviews"],
        ["/admin/reports", "Reports & settings", "Admin reports"],
        ["/admin/server", "Server status", "Admin server status"],
      ] },
      { user: owner, routes: [
        ["/owner/dashboard", "", "Owner dashboard"],
        ["/owner/bookings", "Booking requests", "Owner bookings"],
        ["/owner/cars/new", "Add a car", "Owner add car"],
        [`/owner/cars/${car._id}/edit`, "UI Test", "Owner edit car"],
      ] },
    ];

    for (const session of sessions) {
      const context = await browser.newContext({ viewport: desktop });
      const auth = asUser(session.user);
      await context.addInitScript(({ token, user }) => {
        localStorage.setItem("token", token);
        localStorage.setItem("user", JSON.stringify(user));
      }, auth);
      for (const [route, expected, label] of session.routes) {
        await visit(context, route, expected, label);
      }
      await context.close();
    }

    // Mobile-first checks: 320px, 375px and 425px with the driver dashboard.
    for (const width of [320, 375, 425]) {
      const context = await browser.newContext({ viewport: { width, height: 780 } });
      const auth = asUser(driver);
      await context.addInitScript(({ token, user }) => {
        localStorage.setItem("token", token);
        localStorage.setItem("user", JSON.stringify(user));
      }, auth);
      await visit(context, "/driver", "Your driving day", `Driver mobile ${width}px`);
      await visit(context, "/driver/active-trip", "No trip in progress", `Driver trip mobile ${width}px`);
      await context.close();
    }

    // Tablet admin layout.
    const tablet = await browser.newContext({ viewport: { width: 768, height: 1024 } });
    const adminAuth = asUser(admin);
    await tablet.addInitScript(({ token, user }) => {
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
    }, adminAuth);
    await visit(tablet, "/admin/drivers", "Driver management", "Admin tablet 768px");
    await tablet.close();

    // Laptop and large-desktop breakpoints.
    const laptop = await browser.newContext({ viewport: { width: 1024, height: 768 } });
    const laptopAuth = asUser(admin);
    await laptop.addInitScript(({ token, user }) => {
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
    }, laptopAuth);
    await visit(laptop, "/admin/dashboard", "Dashboard", "Admin laptop 1024px");
    await laptop.close();

    const large = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const largeAuth = asUser(customer);
    await large.addInitScript(({ token, user }) => {
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
    }, largeAuth);
    await visit(large, "/", "Drive something", "Customer desktop 1920px");
    await large.close();

    // Dark theme: the saved preference must apply and persist.
    const dark = await browser.newContext({ viewport: desktop });
    await dark.addInitScript(() => localStorage.setItem("car-rental-theme", "dark"));
    const darkPage = await dark.newPage();
    const darkErrors = [];
    darkPage.on("pageerror", (error) => darkErrors.push(error.message));
    await darkPage.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await darkPage.waitForSelector("#root > *", { timeout: 25000 });
    await darkPage.getByText("Drive something", { exact: false }).first().waitFor({ timeout: 25000 });
    const darkState = await darkPage.evaluate(() => ({
      isDark: document.documentElement.classList.contains("dark"),
      theme: document.documentElement.dataset.theme,
      saved: localStorage.getItem("car-rental-theme"),
      bodyBg: getComputedStyle(document.body).backgroundColor,
    }));
    check(
      "Dark theme is applied and persisted",
      darkErrors.length === 0 && darkState.isDark && darkState.theme === "dark" && darkState.saved === "dark",
      JSON.stringify(darkState)
    );
    await dark.close();

    // Urdu locale: translated driver navigation + RTL direction at 375px.
    const rtl = await browser.newContext({ viewport: { width: 375, height: 780 } });
    const driverAuth = asUser(driver);
    await rtl.addInitScript(({ token, user }) => {
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
      localStorage.setItem("driveeasy-language", "ur");
    }, driverAuth);
    const rtlPage = await rtl.newPage();
    const rtlErrors = [];
    rtlPage.on("pageerror", (error) => rtlErrors.push(error.message));
    await rtlPage.goto(`${BASE}/driver`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await rtlPage.waitForSelector("#root > *", { timeout: 25000 });
    await rtlPage.getByText("جائزہ", { exact: false }).first().waitFor({ timeout: 25000 });
    const rtlState = await rtlPage.evaluate(() => ({
      dir: document.documentElement.dir,
      lang: document.documentElement.lang,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    check("Urdu locale renders translated navigation", rtlErrors.length === 0, rtlErrors.join(" | "));
    check("Urdu locale sets lang=ur and dir=rtl", rtlState.lang === "ur" && rtlState.dir === "rtl", JSON.stringify(rtlState));
    check("RTL driver dashboard has no horizontal overflow", rtlState.overflow <= 2, `${rtlState.overflow}px`);

    const driverHeading = await rtlPage
      .getByText("آپ کا ڈرائیونگ دن", { exact: false })
      .first()
      .waitFor({ timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    check("Urdu locale translates panel page headings", driverHeading, "/driver heading stayed English");

    await rtlPage.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await rtlPage.waitForSelector("#root > *", { timeout: 25000 });
    const homeHeading = await rtlPage
      .getByText("ایسی گاڑی چلائیں", { exact: false })
      .first()
      .waitFor({ timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    check("Urdu locale translates the customer home page", homeHeading, "home hero stayed English");

    await rtlPage.goto(`${BASE}/privacy`, { waitUntil: "domcontentloaded", timeout: 30000 });
    const privacyHeading = await rtlPage
      .getByText("ہم آپ کا ڈیٹا کیسے سنبھالتے ہیں", { exact: false })
      .first()
      .waitFor({ timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    check("Urdu locale translates legal pages", privacyHeading, "privacy page stayed English");

    await rtl.close();
  } finally {
    await browser.close();
    await Promise.all([
      User.deleteMany({ _id: { $in: users.map((user) => user._id) } }),
      DriverProfile.deleteOne({ _id: profile._id }),
      Car.deleteOne({ _id: car._id }),
      Booking.deleteOne({ _id: booking._id }),
    ]);
    await mongoose.disconnect();
  }

  console.log(`\n${passed} passed, ${failed} failed`);
}

try {
  await main();
} catch (error) {
  console.error("UI smoke test crashed:", error);
  process.exitCode = 1;
  await mongoose.disconnect().catch(() => {});
}
process.exit(process.exitCode || 0);
