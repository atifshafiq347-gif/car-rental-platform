import mongoose from "mongoose";
import Car from "../models/Car.js";
import Booking from "../models/Booking.js";
import Review from "../models/Review.js";
import {
  uploadBufferToCloudinary,
  deleteCloudinaryImages,
} from "../middleware/uploadMiddleware.js";

const errorResponse = (res, status, message) =>
  res.status(status).json({ status: "ERROR", message });

const toNumber = (value) => {
  if (value === undefined || value === null || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
};

const uploadImages = async (files = []) => {
  const uploaded = [];
  try {
    for (const file of files) {
      uploaded.push(await uploadBufferToCloudinary(file.buffer, "car-rental/cars", file.mimetype));
    }
    return uploaded;
  } catch (error) {
    await deleteCloudinaryImages(uploaded);
    throw error;
  }
};

export const createCar = async (req, res, next) => {
  let uploadedImages = [];
  try {
    const { brand, model, year, category, location, pricePerDay } = req.body;

    if (!brand || !model || !year || !category || !location || pricePerDay === undefined) {
      return errorResponse(
        res,
        400,
        "brand, model, year, category, location, and pricePerDay are required."
      );
    }

    const numericYear = toNumber(year);
    const numericPrice = toNumber(pricePerDay);
    if (!Number.isInteger(numericYear) || numericYear < 1950) {
      return errorResponse(res, 400, "Please provide a valid year.");
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      return errorResponse(res, 400, "pricePerDay must be a non-negative number.");
    }
    if (!req.files?.length) {
      return errorResponse(res, 400, "Upload at least one image using the 'images' field.");
    }

    uploadedImages = await uploadImages(req.files);

    const car = await Car.create({
      owner: req.user._id,
      brand,
      model,
      year: numericYear,
      category,
      location,
      pricePerDay: numericPrice,
      description: req.body.description || "",
      transmission: req.body.transmission || "",
      fuelType: req.body.fuelType || "",
      seats: toNumber(req.body.seats) || 5,
      images: uploadedImages,
      status: "pending",
      isAvailable: true,
    });

    return res.status(201).json({
      status: "SUCCESS",
      message: "Car created and submitted for admin approval.",
      car,
    });
  } catch (error) {
    await deleteCloudinaryImages(uploadedImages).catch(() => {});
    next(error);
  }
};

export const updateCar = async (req, res, next) => {
  let newImages = [];
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return errorResponse(res, 400, "Invalid car ID.");
    }

    const car = await Car.findById(req.params.id);
    if (!car) return errorResponse(res, 404, "Car not found.");
    if (String(car.owner) !== String(req.user._id)) {
      return errorResponse(res, 403, "You can only update your own cars.");
    }

    const fields = [
      "brand", "model", "category", "location", "description",
      "transmission", "fuelType", "year", "pricePerDay", "seats",
    ];
    let contentChanged = false;

    for (const field of fields) {
      if (req.body[field] === undefined) continue;
      const previous = String(car[field] ?? "");

      if (["year", "pricePerDay", "seats"].includes(field)) {
        const value = toNumber(req.body[field]);
        if (!Number.isFinite(value)) return errorResponse(res, 400, `Invalid ${field}.`);
        if (field === "year" && (!Number.isInteger(value) || value < 1950)) {
          return errorResponse(res, 400, "Invalid year.");
        }
        if (field === "pricePerDay" && value < 0) {
          return errorResponse(res, 400, "pricePerDay cannot be negative.");
        }
        if (field === "seats" && (!Number.isInteger(value) || value < 1)) {
          return errorResponse(res, 400, "seats must be a positive integer.");
        }
        if (String(value) !== previous) contentChanged = true;
        car[field] = value;
      } else {
        if (String(req.body[field]) !== previous) contentChanged = true;
        car[field] = req.body[field];
      }
    }

    if (req.body.isAvailable !== undefined) {
      if (req.body.isAvailable === true || req.body.isAvailable === "true") {
        car.isAvailable = true;
      } else if (req.body.isAvailable === false || req.body.isAvailable === "false") {
        car.isAvailable = false;
      } else {
        return errorResponse(res, 400, "isAvailable must be true or false.");
      }
    }

    const oldImages = car.images.map((image) => ({ ...image.toObject() }));
    if (req.files?.length) {
      newImages = await uploadImages(req.files);
      car.images = newImages;
      contentChanged = true;
    }

    // Availability toggles are operational and must not invalidate an
    // approved listing. Any actual listing change returns to pending review.
    if (contentChanged) car.status = "pending";
    await car.save();

    if (req.files?.length) {
      await deleteCloudinaryImages(oldImages).catch(() => {});
    }

    return res.json({
      status: "SUCCESS",
      message: contentChanged
        ? "Car updated and sent for approval."
        : "Car updated.",
      car,
    });
  } catch (error) {
    await deleteCloudinaryImages(newImages).catch(() => {});
    next(error);
  }
};

export const deleteCar = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return errorResponse(res, 400, "Invalid car ID.");
    }

    const car = await Car.findById(req.params.id);
    if (!car) return errorResponse(res, 404, "Car not found.");
    if (req.user.role !== "admin" && String(car.owner) !== String(req.user._id)) {
      return errorResponse(res, 403, "You can only delete your own cars.");
    }
    if (
      req.user.role === "owner" &&
      (req.user.ownerApproved !== true || req.user.ownerApprovalStatus === "rejected")
    ) {
      return errorResponse(res, 403, "Your owner account must be approved before managing car listings.");
    }

    // A booking stores only the car reference, so deleting the car would
    // orphan rental history, payments and driver trips. Owners can hide a
    // listing instead by switching it to unavailable.
    const booking = await Booking.findOne({ car: car._id })
      .select("_id status")
      .lean();
    if (booking) {
      const active = ["pending", "confirmed"].includes(booking.status);
      return errorResponse(
        res,
        409,
        active
          ? "This car has an active booking. Complete or cancel it before deleting the listing."
          : "This car has booking history and cannot be deleted without losing records. Mark it unavailable instead."
      );
    }

    await car.deleteOne();
    await deleteCloudinaryImages(car.images).catch(() => {});
    return res.json({ status: "SUCCESS", message: "Car deleted successfully." });
  } catch (error) {
    next(error);
  }
};

export const getMyCars = async (req, res, next) => {
  try {
    const cars = await Car.find({ owner: req.user._id }).sort({ createdAt: -1 });
    return res.json({ status: "SUCCESS", count: cars.length, cars });
  } catch (error) {
    next(error);
  }
};

export const getAllCars = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const filter = { status: "approved", isAvailable: true };
    const andConditions = [];

    const search = String(req.query.search || req.query.keyword || "").trim();
    if (search) {
      const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      andConditions.push({
        $or: [
          { brand: { $regex: safeSearch, $options: "i" } },
          { model: { $regex: safeSearch, $options: "i" } },
          { location: { $regex: safeSearch, $options: "i" } },
          { description: { $regex: safeSearch, $options: "i" } },
        ],
      });
    }

    for (const field of ["location", "brand", "category", "transmission"]) {
      if (req.query[field]) {
        const safeValue = String(req.query[field]).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter[field] = { $regex: safeValue, $options: "i" };
      }
    }

    // Date availability: a car is unavailable when a pending/confirmed booking
    // overlaps the requested pickup and return dates.
    const pickupDate = req.query.pickupDate ? new Date(req.query.pickupDate) : null;
    const returnDate = req.query.returnDate ? new Date(req.query.returnDate) : null;
    if (pickupDate && !Number.isNaN(pickupDate.getTime())) {
      const end = returnDate && !Number.isNaN(returnDate.getTime()) && returnDate > pickupDate
        ? returnDate
        : new Date(pickupDate.getTime() + 24 * 60 * 60 * 1000);
      const conflicts = await Booking.find({
        status: { $in: ["pending", "confirmed"] },
        startDate: { $lt: end },
        endDate: { $gt: pickupDate },
      }).distinct("car");
      if (conflicts.length) {
        andConditions.push({ _id: { $nin: conflicts } });
      }
    } else if (returnDate && !Number.isNaN(returnDate.getTime())) {
      return errorResponse(res, 400, "Choose a pickup date before the return date.");
    }

    if (andConditions.length) filter.$and = andConditions;

    const priceMin = toNumber(req.query.priceMin);
    const priceMax = toNumber(req.query.priceMax);
    if (Number.isNaN(priceMin) || Number.isNaN(priceMax)) {
      return errorResponse(res, 400, "priceMin and priceMax must be valid numbers.");
    }
    if (priceMin !== undefined || priceMax !== undefined) {
      filter.pricePerDay = {};
      if (priceMin !== undefined) filter.pricePerDay.$gte = priceMin;
      if (priceMax !== undefined) filter.pricePerDay.$lte = priceMax;
    }
    if (priceMin !== undefined && priceMax !== undefined && priceMin > priceMax) {
      return errorResponse(res, 400, "priceMin cannot be greater than priceMax.");
    }

    const [cars, total] = await Promise.all([
      Car.find(filter)
        .populate("owner", "name avatar")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Car.countDocuments(filter),
    ]);

    return res.json({
      status: "SUCCESS",
      count: cars.length,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      cars,
    });
  } catch (error) {
    next(error);
  }
};

export const getCarById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return errorResponse(res, 400, "Invalid car ID.");
    }

    const car = await Car.findOne({
      _id: req.params.id,
      status: "approved",
      isAvailable: true,
    }).populate("owner", "name avatar");

    if (!car) return errorResponse(res, 404, "Car not found or not available.");

    // Reviews are stored in the Review collection (not embedded in Car).
    // Fetch visible reviews separately so this endpoint returns the real review data.
    const reviews = await Review.find({
      car: car._id,
      moderationStatus: "visible",
    })
      .populate("user", "name avatar")
      .sort({ createdAt: -1 })
      .limit(20);

    return res.json({ status: "SUCCESS", car, reviews });
  } catch (error) {
    next(error);
  }
};

export const approveCar = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return errorResponse(res, 400, "Invalid car ID.");
    }
    const car = await Car.findById(req.params.id).populate("owner", "name email ownerApproved ownerApprovalStatus");
    if (!car) return errorResponse(res, 404, "Car not found.");
    if (!car.owner || car.owner.ownerApproved !== true || car.owner.ownerApprovalStatus === "rejected") {
      return errorResponse(res, 409, "Approve this car's owner before approving the listing.");
    }
    car.status = "approved";
    await car.save();
    return res.json({ status: "SUCCESS", message: "Car approved.", car });
  } catch (error) {
    next(error);
  }
};

export const rejectCar = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return errorResponse(res, 400, "Invalid car ID.");
    }
    const car = await Car.findByIdAndUpdate(
      req.params.id,
      { status: "rejected" },
      { returnDocument: "after", runValidators: true }
    );
    if (!car) return errorResponse(res, 404, "Car not found.");
    return res.json({ status: "SUCCESS", message: "Car rejected.", car });
  } catch (error) {
    next(error);
  }
};
