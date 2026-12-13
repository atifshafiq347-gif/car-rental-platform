import express from "express";
import {
  registerUser,
  loginUser,
  requestRegisterOtp,
  verifyRegisterOtp,
  requestLoginOtp,
  verifyLoginOtp,
  resendOtp,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
  getMe,
  logoutUser,
  updateProfile,
  uploadAvatar,
  changePassword,
  startGoogleOAuth,
  finishGoogleOAuth,
  startGitHubOAuth,
  finishGitHubOAuth,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { authLimiter, rateLimit, uploadLimiter } from "../middleware/rateLimitMiddleware.js";
import { uploadAvatarImage, validateImageContents } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// OTP delivery is expensive and abusable, so sending endpoints are throttled.
const otpSendLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 12, scope: "otp-send" });
const otpVerifyLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 30, scope: "otp-verify" });

router.get("/google", authLimiter, startGoogleOAuth);
router.get("/google/callback", finishGoogleOAuth);
router.get("/github", authLimiter, startGitHubOAuth);
router.get("/github/callback", finishGitHubOAuth);

// Two-step OTP registration: details first, then the 6-digit code.
router.post("/register/request-otp", authLimiter, otpSendLimiter, requestRegisterOtp);
router.post("/register/verify-otp", authLimiter, otpVerifyLimiter, verifyRegisterOtp);

// Two-step OTP login: password first, then a code sent to the mobile number.
router.post("/login/request-otp", authLimiter, otpSendLimiter, requestLoginOtp);
router.post("/login/verify-otp", authLimiter, otpVerifyLimiter, verifyLoginOtp);

router.post("/otp/resend", authLimiter, otpSendLimiter, resendOtp);

// Password reset also uses a short-lived, hashed one-time code.
router.post("/forgot-password", authLimiter, otpSendLimiter, requestPasswordResetOtp);
router.post("/reset-password", authLimiter, otpVerifyLimiter, resetPasswordWithOtp);

// Retired password-only endpoints return an actionable OTP_REQUIRED error.
router.post("/register", authLimiter, registerUser);
router.post("/login", authLimiter, loginUser);

router.get("/me", protect, getMe);
router.post("/logout", protect, logoutUser);
router.put("/profile", protect, updateProfile);
router.post("/avatar", protect, uploadLimiter, uploadAvatarImage, validateImageContents, uploadAvatar);
router.put("/change-password", protect, changePassword);

export default router;
