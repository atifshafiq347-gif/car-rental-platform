import express from "express";
import {
  createCar,
  updateCar,
  deleteCar,
  getMyCars,
  getAllCars,
  getCarById,
  approveCar,
  rejectCar,
} from "../controllers/carController.js";
import { protect, authorize, requireApprovedOwner } from "../middleware/authMiddleware.js";
import { uploadCarImages, validateImageContents } from "../middleware/uploadMiddleware.js";
import { uploadLimiter } from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

// Put /my-cars before /:id so it is matched correctly.
router.get("/my-cars", protect, authorize("owner"), getMyCars);
router.post("/", protect, authorize("owner"), requireApprovedOwner, uploadLimiter, uploadCarImages, validateImageContents, createCar);
router.put("/:id", protect, authorize("owner"), requireApprovedOwner, uploadLimiter, uploadCarImages, validateImageContents, updateCar);
router.delete("/:id", protect, authorize("owner", "admin"), deleteCar);

router.put("/:id/approve", protect, authorize("admin"), approveCar);
router.put("/:id/reject", protect, authorize("admin"), rejectCar);

router.get("/", getAllCars);
router.get("/:id", getCarById);

export default router;
