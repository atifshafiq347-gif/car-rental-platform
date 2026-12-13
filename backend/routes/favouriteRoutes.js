import express from "express";
import {
  listFavourites,
  addFavourite,
  removeFavourite,
} from "../controllers/favouriteController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect);
router.get("/", listFavourites);
router.post("/:carId", addFavourite);
router.delete("/:carId", removeFavourite);

export default router;
