import mongoose from "mongoose";

import SavedLocation from "../models/SavedLocation.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });

export const listSavedLocations = async (req, res, next) => {
  try {
    const locations = await SavedLocation.find({ user: req.user._id }).sort({ createdAt: -1 });
    return res.json({ status: "SUCCESS", locations });
  } catch (error) {
    return next(error);
  }
};

export const createSavedLocation = async (req, res, next) => {
  try {
    const label = String(req.body.label || "").trim();
    const address = String(req.body.address || "").trim();
    if (!label || !address) return fail(res, 400, "Label and address are required.");
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    const location = await SavedLocation.create({
      user: req.user._id,
      label: label.slice(0, 80),
      address: address.slice(0, 300),
      ...(Number.isFinite(lat) && lat >= -90 && lat <= 90 ? { lat } : {}),
      ...(Number.isFinite(lng) && lng >= -180 && lng <= 180 ? { lng } : {}),
    });
    return res.status(201).json({ status: "SUCCESS", location });
  } catch (error) {
    return next(error);
  }
};

export const deleteSavedLocation = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid location ID.");
    const deleted = await SavedLocation.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return fail(res, 404, "Saved location not found.");
    return res.json({ status: "SUCCESS", message: "Saved location removed." });
  } catch (error) {
    return next(error);
  }
};
