import express from "express";
import {
  listSavedLocations,
  createSavedLocation,
  deleteSavedLocation,
} from "../controllers/savedLocationController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect);
router.get("/", listSavedLocations);
router.post("/", createSavedLocation);
router.delete("/:id", deleteSavedLocation);

export default router;
