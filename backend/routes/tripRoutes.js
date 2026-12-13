import express from "express";
import {
  getActiveTrip,
  getTripByBooking,
  getTripLocation,
  postTripLocation,
  cancelTrip,
  getTripDriver,
} from "../controllers/tripController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect);

router.get("/active", getActiveTrip);
router.get("/booking/:bookingId", getTripByBooking);
router.get("/:id/location", getTripLocation);
router.post("/:id/location", authorize("driver"), postTripLocation);
router.get("/:id/driver", getTripDriver);
router.post("/:id/cancel", cancelTrip);

export default router;
