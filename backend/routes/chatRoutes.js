import express from "express";
import {
  getConversation,
  sendMessageRest,
  markConversationRead,
  listConversations,
} from "../controllers/chatController.js";
import { protect } from "../middleware/authMiddleware.js";
import { rateLimit } from "../middleware/rateLimitMiddleware.js";

const router = express.Router();
router.use(protect);

router.get("/conversations", listConversations);
router.get("/booking/:bookingId", getConversation);
router.post(
  "/booking/:bookingId/messages",
  rateLimit({ scope: "chat-rest", windowMs: 10_000, max: 10 }),
  sendMessageRest
);
router.patch("/booking/:bookingId/read", markConversationRead);

export default router;
