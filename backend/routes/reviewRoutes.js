import express from "express";
import { createReview, getCarReviews, deleteReview } from "../controllers/reviewController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();
router.get("/:carId", getCarReviews);
router.post("/", protect, authorize("user"), createReview);
router.delete("/:id", protect, deleteReview);
export default router;
