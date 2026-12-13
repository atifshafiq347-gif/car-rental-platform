import { verifyToken } from "../utils/generateToken.js";
import User from "../models/User.js";
import { recordSecurityEvent } from "../utils/securityLog.js";

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      recordSecurityEvent("AUTH_REJECTED", req, { reason: "missing_token" });
      return res.status(401).json({
        status: "ERROR",
        message: "Not authorized. Please provide a Bearer token.",
      });
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
      recordSecurityEvent("AUTH_REJECTED", req, { reason: "empty_token" });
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

    const decoded = verifyToken(token);
    const userId = decoded.id || decoded.userId;

    if (!userId) {
      recordSecurityEvent("AUTH_REJECTED", req, { reason: "invalid_claims" });
      return res.status(401).json({
        status: "ERROR",
        message: "Invalid authentication token.",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      recordSecurityEvent("AUTH_REJECTED", req, { reason: "account_not_found" });
      return res.status(401).json({
        status: "ERROR",
        message: "The account for this token no longer exists.",
      });
    }

    // Password changes/resets bump tokenVersion, which revokes older tokens.
    if (Number(decoded.tv || 0) !== Number(user.tokenVersion || 0)) {
      recordSecurityEvent("AUTH_REJECTED", req, { reason: "session_revoked" });
      return res.status(401).json({
        status: "ERROR",
        code: "SESSION_REVOKED",
        message: "This session is no longer valid. Please log in again.",
      });
    }

    if (user.isBlocked) {
      recordSecurityEvent("BLOCKED_ACCOUNT_ACCESS", req, { reason: "blocked" });
      return res.status(403).json({
        status: "ERROR",
        message: "This account has been blocked.",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      recordSecurityEvent("AUTH_REJECTED", req, {
        reason: error.name === "TokenExpiredError" ? "token_expired" : "invalid_token",
      });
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
    recordSecurityEvent("ACCESS_DENIED", req, { role: req.user.role });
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

/** Admin passes; owners must be approved. For routes shared by both roles. */
const requireApprovedOwnerOrAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ status: "ERROR", message: "Authentication is required." });
  }
  if (req.user.role === "admin") return next();
  if (req.user.role !== "owner") {
    return res.status(403).json({ status: "ERROR", message: "Owner or admin access is required." });
  }
  if (req.user.ownerApproved !== true || req.user.ownerApprovalStatus === "rejected") {
    return res.status(403).json({ status: "ERROR", message: "Your owner account must be approved first." });
  }
  return next();
};

export { protect, authorize, requireApprovedOwner, requireApprovedOwnerOrAdmin };
