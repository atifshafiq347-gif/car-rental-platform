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
  updateProfile,
  uploadAvatar,
  changePassword,
  startGoogleOAuth,
  finishGoogleOAuth,
  startGitHubOAuth,
  finishGitHubOAuth,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { rateLimit } from "../middleware/rateLimitMiddleware.js";
import { uploadAvatarImage } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// OTP delivery is expensive and abusable, so sending endpoints are throttled.
const otpSendLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 12, scope: "otp-send" });
const otpVerifyLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 30, scope: "otp-verify" });

router.get("/google", startGoogleOAuth);
router.get("/google/callback", finishGoogleOAuth);
router.get("/github", startGitHubOAuth);
router.get("/github/callback", finishGitHubOAuth);

// Two-step OTP registration: details first, then the 6-digit code.
router.post("/register/request-otp", otpSendLimiter, requestRegisterOtp);
router.post("/register/verify-otp", otpVerifyLimiter, verifyRegisterOtp);

// Two-step OTP login: password first, then a code sent to the mobile number.
router.post("/login/request-otp", otpSendLimiter, requestLoginOtp);
router.post("/login/verify-otp", otpVerifyLimiter, verifyLoginOtp);

router.post("/otp/resend", otpSendLimiter, resendOtp);

// Password reset also uses a short-lived, hashed one-time code.
router.post("/forgot-password", otpSendLimiter, requestPasswordResetOtp);
router.post("/reset-password", otpVerifyLimiter, resetPasswordWithOtp);

// Retired password-only endpoints return an actionable OTP_REQUIRED error.
router.post("/register", registerUser);
router.post("/login", loginUser);

router.get("/me", protect, getMe);
router.put("/profile", protect, updateProfile);
router.post("/avatar", protect, uploadAvatarImage, uploadAvatar);
router.put("/change-password", protect, changePassword);

export default router;
