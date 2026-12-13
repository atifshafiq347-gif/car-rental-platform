import express from "express";
import {
  createSupportMessage,
  getSupportMessages,
  updateSupportMessage,
} from "../controllers/supportController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();
router.post("/", createSupportMessage);
router.get("/", protect, authorize("admin"), getSupportMessages);
router.patch("/:id", protect, authorize("admin"), updateSupportMessage);
export default router;
