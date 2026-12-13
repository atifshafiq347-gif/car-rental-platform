import express from "express";
import {
  createBooking,
  estimateBooking,
  getMyBookings,
  getOwnerBookings,
  updateBookingStatus,
  getAllBookings,
} from "../controllers/bookingController.js";
import { protect, authorize, requireApprovedOwner } from "../middleware/authMiddleware.js";

const router = express.Router();

// Specific paths first, before any parameterized route.
router.post("/estimate", protect, authorize("user"), estimateBooking);
router.post("/", protect, authorize("user"), createBooking);
router.get("/my-bookings", protect, authorize("user"), getMyBookings);
router.get("/owner-bookings", protect, authorize("owner"), requireApprovedOwner, getOwnerBookings);
router.get("/", protect, authorize("admin"), getAllBookings);
router.put("/:id/status", protect, updateBookingStatus);

export default router;
