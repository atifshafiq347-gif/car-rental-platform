import express from "express";
import {
  createPaymentIntent,
  confirmPayment,
  getPaymentHistory,
  getPaymentConfig,
  mockConfirmPayment,
  processAlternatePayment,
  processCardPayment,
} from "../controllers/paymentController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import { rateLimit } from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

const cardAttemptLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 40,
  scope: "card-payment",
});

router.get("/config", protect, authorize("user"), getPaymentConfig);
router.post("/create-intent", protect, authorize("user"), createPaymentIntent);
router.post("/confirm", protect, authorize("user"), confirmPayment);
router.post("/process-card", protect, authorize("user"), cardAttemptLimiter, processCardPayment);
router.post("/process-method", protect, authorize("user"), cardAttemptLimiter, processAlternatePayment);
router.post("/mock-confirm", protect, authorize("user"), mockConfirmPayment);
router.get("/history", protect, authorize("user"), getPaymentHistory);

export default router;
