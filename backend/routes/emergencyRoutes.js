import express from "express";
import {
  createEmergencyAlert,
  getMyEmergencyAlerts,
  getAllEmergencyAlerts,
  updateEmergencyAlert,
} from "../controllers/emergencyController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect);

router.post("/", createEmergencyAlert);
router.get("/mine", getMyEmergencyAlerts);
router.get("/", authorize("admin"), getAllEmergencyAlerts);
router.patch("/:id", authorize("admin"), updateEmergencyAlert);

export default router;
