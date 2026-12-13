import jwt from "jsonwebtoken";
import User from "../models/User.js";

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        status: "ERROR",
        message: "Not authorized. Please provide a Bearer token.",
      });
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
      return res.status(401).json({
        status: "ERROR",
        message: "Authentication token is missing.",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        status: "ERROR",
        message: "JWT_SECRET is not configured on the server.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id || decoded.userId;

    if (!userId) {
      return res.status(401).json({
        status: "ERROR",
        message: "Invalid authentication token.",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(401).json({
        status: "ERROR",
        message: "The account for this token no longer exists.",
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        status: "ERROR",
        message: "This account has been blocked.",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({
        status: "ERROR",
        message: error.name === "TokenExpiredError"
          ? "Token expired. Please log in again."
          : "Invalid authentication token.",
      });
    }
    next(error);
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      status: "ERROR",
      message: "Authentication is required.",
    });
  }

  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      status: "ERROR",
      message: "You do not have permission to access this resource.",
    });
  }

  next();
};


const requireApprovedOwner = (req, res, next) => {
  if (!req.user || req.user.role !== "owner") {
    return res.status(403).json({ status: "ERROR", message: "Owner access is required." });
  }
  if (req.user.ownerApproved !== true || req.user.ownerApprovalStatus === "rejected") {
    return res.status(403).json({ status: "ERROR", message: "Your owner account must be approved before managing car listings." });
  }
  next();
};

export { protect, authorize, requireApprovedOwner };
