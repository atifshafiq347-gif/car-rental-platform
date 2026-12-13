import express from "express";
import {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  getPushConfig,
  subscribePush,
  unsubscribePush,
} from "../controllers/notificationController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect);
router.get("/", getMyNotifications);
router.patch("/read-all", markAllAsRead);
router.get("/push/config", getPushConfig);
router.post("/push/subscribe", subscribePush);
router.delete("/push/subscribe", unsubscribePush);
router.patch("/:id/read", markAsRead);
export default router;
