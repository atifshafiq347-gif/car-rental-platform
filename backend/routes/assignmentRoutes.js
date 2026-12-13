import express from "express";
import {
  createAssignment,
  cancelAssignment,
  getBookingAssignment,
} from "../controllers/assignmentController.js";
import { getAssignableDrivers } from "../controllers/adminDriverController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect);

router.get("/drivers/available", authorize("admin", "owner"), getAssignableDrivers);
router.get("/booking/:bookingId", getBookingAssignment);
router.post("/", authorize("admin", "owner"), createAssignment);
router.patch("/:id/cancel", authorize("admin", "owner"), cancelAssignment);

export default router;
