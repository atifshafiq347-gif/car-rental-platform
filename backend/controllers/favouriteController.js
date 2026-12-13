import mongoose from "mongoose";

import FavouriteCar from "../models/FavouriteCar.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });

export const listFavourites = async (req, res, next) => {
  try {
    const favourites = await FavouriteCar.find({ user: req.user._id })
      .populate("car")
      .sort({ createdAt: -1 });
    return res.json({
      status: "SUCCESS",
      favourites: favourites.filter((item) => item.car),
    });
  } catch (error) {
    return next(error);
  }
};

export const addFavourite = async (req, res, next) => {
  try {
    const { carId } = req.params;
    if (!mongoose.isValidObjectId(carId)) return fail(res, 400, "Invalid car ID.");
    const favourite = await FavouriteCar.findOneAndUpdate(
      { user: req.user._id, car: carId },
      { $setOnInsert: { user: req.user._id, car: carId } },
      { upsert: true, returnDocument: "after" }
    );
    return res.status(201).json({ status: "SUCCESS", favourite });
  } catch (error) {
    return next(error);
  }
};

export const removeFavourite = async (req, res, next) => {
  try {
    const { carId } = req.params;
    if (!mongoose.isValidObjectId(carId)) return fail(res, 400, "Invalid car ID.");
    await FavouriteCar.deleteOne({ user: req.user._id, car: carId });
    return res.json({ status: "SUCCESS", message: "Removed from favourites." });
  } catch (error) {
    return next(error);
  }
};
