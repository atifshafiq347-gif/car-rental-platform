import express from "express";
import { getAgreement, acceptAgreement } from "../controllers/agreementController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect);
router.get("/:bookingId", getAgreement);
router.post("/:bookingId", acceptAgreement);

export default router;
