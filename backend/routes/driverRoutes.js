import express from "express";
import {
  registerDriver,
  getMyDriverProfile,
  updateMyDriverProfile,
  uploadDriverDocument,
  deleteDriverDocument,
  setAvailability,
  getDriverDashboard,
  getMyAssignments,
  acceptAssignment,
  rejectAssignment,
  updateTripStatus,
  verifyPickup,
  getDriverTrips,
  getDriverEarnings,
  getDriverReviews,
  createDriverReview,
  getBookingDriver,
} from "../controllers/driverController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
  attachDriverProfile,
  requireApprovedDriver,
} from "../middleware/driverMiddleware.js";
import {
  uploadDriverDocument as uploadDocumentMiddleware,
  validateImageContents,
} from "../middleware/uploadMiddleware.js";
import { rateLimit, uploadLimiter } from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

router.use(protect);

// Customer-facing driver information for a booking they own.
router.get("/booking/:bookingId", getBookingDriver);
router.post("/reviews", authorize("user"), createDriverReview);

// Driver onboarding
router.post("/register", registerDriver);
router.get("/me", authorize("driver"), attachDriverProfile, getMyDriverProfile);
router.put("/me", authorize("driver"), attachDriverProfile, updateMyDriverProfile);
router.post(
  "/me/documents",
  authorize("driver"),
  attachDriverProfile,
  uploadLimiter,
  uploadDocumentMiddleware,
  validateImageContents,
  uploadDriverDocument
);
router.delete(
  "/me/documents/:documentId",
  authorize("driver"),
  attachDriverProfile,
  deleteDriverDocument
);
router.patch("/me/availability", authorize("driver"), attachDriverProfile, setAvailability);

// Dashboard & work
router.get("/dashboard", authorize("driver"), attachDriverProfile, getDriverDashboard);
router.get("/assignments", authorize("driver"), getMyAssignments);
router.post(
  "/assignments/:id/accept",
  authorize("driver"),
  attachDriverProfile,
  requireApprovedDriver,
  acceptAssignment
);
router.post(
  "/assignments/:id/reject",
  authorize("driver"),
  rateLimit({ scope: "assignment-reject", windowMs: 60_000, max: 20 }),
  rejectAssignment
);
router.patch("/trips/:id/status", authorize("driver"), updateTripStatus);
router.post(
  "/trips/:id/verify-pickup",
  authorize("driver"),
  rateLimit({ scope: "pickup-code", windowMs: 60_000, max: 8 }),
  verifyPickup
);
router.get("/trips", authorize("driver"), getDriverTrips);
router.get("/earnings", authorize("driver"), getDriverEarnings);
router.get("/reviews", authorize("driver"), getDriverReviews);

export default router;
