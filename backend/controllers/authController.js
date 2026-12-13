import mongoose from "mongoose";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import OtpChallenge from "../models/OtpChallenge.js";
import generateToken from "../utils/generateToken.js";
import { validatePassword } from "../utils/passwordPolicy.js";
import { recordSecurityEvent } from "../utils/securityLog.js";
import {
  deliverOtp,
  generateOtpCode,
  hashOtp,
  isValidEmail,
  maskEmail,
  normalizePhone,
  otpMatches,
} from "../utils/otp.js";
import { uploadBufferToCloudinary } from "../middleware/uploadMiddleware.js";

const OTP_TTL_MINUTES = Math.max(5, Number(process.env.OTP_TTL_MINUTES || 10));
const OTP_RESEND_SECONDS = Math.max(30, Number(process.env.OTP_RESEND_SECONDS || 45));
const OTP_MAX_RESENDS = Math.max(1, Number(process.env.OTP_MAX_RESENDS || 5));
const LOGIN_MAX_ATTEMPTS = Math.max(3, Number(process.env.LOGIN_MAX_ATTEMPTS || 5));
const LOGIN_LOCK_MINUTES = Math.max(1, Number(process.env.LOGIN_LOCK_MINUTES || 15));

// Compared against when the email does not exist so response timing does not
// reveal whether an account is registered.
const DUMMY_PASSWORD_HASH = "$2b$12$QS3NicWsw3rui4EO7HxVIObbZqQghrLZmefyNR7JomI2sCQPD/F0K";

const publicUser = (user) => {
  const data = user.toObject ? user.toObject() : { ...user };
  delete data.password;
  delete data.__v;
  delete data.tokenVersion;
  delete data.failedLoginAttempts;
  delete data.lockUntil;
  return data;
};

function fail(res, status, message, extra = {}) {
  return res.status(status).json({ status: "ERROR", message, ...extra });
}

function otpDestinationList(challenge, channels) {
  const destinations = [];
  if (channels.includes("email")) {
    destinations.push({ channel: "email", label: "email", destination: maskEmail(challenge.email) });
  }
  return destinations;
}

function buildOtpPayload({ challenge, delivery }) {
  const destinations = otpDestinationList(challenge, delivery.channels);

  return {
    status: "SUCCESS",
    message: `Verification code sent to ${maskEmail(challenge.email)}.`,
    challengeId: challenge._id.toString(),
    purpose: challenge.purpose,
    destinations,
    emailHint: maskEmail(challenge.email),
    channels: delivery.channels,
    delivered: delivery.channels.includes("email"),
    deliveryFailures: process.env.NODE_ENV === "production" ? undefined : delivery.failures,
    expiresInSeconds: Math.max(0, Math.round((challenge.expiresAt.getTime() - Date.now()) / 1000)),
    resendAfterSeconds: Math.max(0, Math.round((challenge.resendAvailableAt.getTime() - Date.now()) / 1000)),
  };
}

async function removeExpiredChallenges(filter) {
  // TTL cleanup runs in the background; this keeps the current account tidy
  // without depending on MongoDB's 60-second TTL monitor.
  await OtpChallenge.deleteMany({ ...filter, expiresAt: { $lte: new Date() } }).catch(() => {});
}

async function enforceResendCooldown(userId, purpose) {
  const latest = await OtpChallenge.findOne({ user: userId, purpose, consumedAt: null })
    .sort({ createdAt: -1 })
    .select("resendAvailableAt");
  if (!latest) return 0;
  const wait = Math.ceil((latest.resendAvailableAt.getTime() - Date.now()) / 1000);
  return wait > 0 ? wait : 0;
}

async function createAndDeliverChallenge({ user, purpose, email, phone, name }) {
  const code = generateOtpCode();
  const now = Date.now();

  // Invalidate any older code for this purpose so only the latest one works.
  await OtpChallenge.updateMany(
    { user: user._id, purpose, consumedAt: null },
    { $set: { consumedAt: new Date() } },
  );

  const challenge = await OtpChallenge.create({
    purpose,
    user: user._id,
    email,
    phone,
    codeHash: hashOtp(code),
    channels: [],
    resendAvailableAt: new Date(now + OTP_RESEND_SECONDS * 1000),
    expiresAt: new Date(now + OTP_TTL_MINUTES * 60 * 1000),
  });

  const delivery = await deliverOtp({ email, code, purpose, name });
  challenge.channels = delivery.channels;
  await challenge.save();

  if (!delivery.channels.includes("email")) {
    await OtpChallenge.deleteOne({ _id: challenge._id }).catch(() => {});
    return { delivery, challenge, code, error: true };
  }

  return { delivery, challenge, code };
}

async function loadChallenge(challengeId, purpose) {
  if (!mongoose.isValidObjectId(challengeId)) {
    return { status: 400, message: "Invalid verification request. Please start again." };
  }
  const challenge = await OtpChallenge.findOne({ _id: challengeId, purpose }).select("+codeHash");
  if (!challenge) {
    return { status: 400, message: "This verification request is invalid or has expired. Please start again." };
  }
  if (challenge.consumedAt) {
    return { status: 409, message: "This code has already been used. Please request a new one." };
  }
  if (challenge.expiresAt.getTime() <= Date.now()) {
    return { status: 410, message: "This code has expired. Please request a new one." };
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    return { status: 429, message: "Too many incorrect attempts. Request a new code to continue." };
  }
  return { challenge };
}

async function claimChallengeCode(challenge, code) {
  if (!otpMatches(String(code || "").trim(), challenge.codeHash)) {
    challenge.attempts += 1;
    await challenge.save();
    const remaining = Math.max(0, challenge.maxAttempts - challenge.attempts);
    return {
      ok: false,
      status: 401,
      message:
        remaining > 0
          ? `Incorrect verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
          : "Incorrect verification code. Request a new code to continue.",
      attemptsRemaining: remaining,
    };
  }

  // Atomically consume the challenge to prevent two simultaneous verifications.
  const claimed = await OtpChallenge.findOneAndUpdate(
    { _id: challenge._id, consumedAt: null },
    { $set: { consumedAt: new Date(), expiresAt: new Date(Date.now() + 60_000) } },
    { returnDocument: "after" },
  );
  if (!claimed) {
    return { ok: false, status: 409, message: "This code has already been used. Please request a new one." };
  }
  return { ok: true };
}

async function verifyAndIssueSession({ req, res, challenge, code, purpose }) {
  const claim = await claimChallengeCode(challenge, code);
  if (!claim.ok) {
    recordSecurityEvent("OTP_FAILED", req, { reason: "invalid_code" });
    return fail(res, claim.status, claim.message, { attemptsRemaining: claim.attemptsRemaining });
  }

  const user = await User.findById(challenge.user);
  if (!user) {
    return fail(res, 404, "This account no longer exists.", { code: "ACCOUNT_NOT_FOUND" });
  }
  if (user.isBlocked) {
    return fail(res, 403, "This account has been blocked. Contact support.", { code: "ACCOUNT_BLOCKED" });
  }

  if (purpose === "register" || purpose === "login") {
    if (!user.emailVerified) user.emailVerified = true;
    if (challenge.phone && !user.phone) user.phone = challenge.phone;
    await user.save();
  }

  const token = generateToken(user);
  return res.status(200).json({
    status: "SUCCESS",
    message: purpose === "register" ? "Your account is verified and ready." : "Login successful.",
    token,
    user: publicUser(user),
  });
}

const requestRegisterOtp = async (req, res, next) => {
  try {
    const { name, email, password, role, phone } = req.body || {};

    if (!name?.trim() || !email?.trim() || !password) {
      return fail(res, 400, "Name, email, and password are required.", {
        code: "MISSING_FIELDS",
      });
    }
    if (!isValidEmail(email)) {
      return fail(res, 400, "Enter a valid email address.", { code: "INVALID_EMAIL" });
    }
    if (phone?.trim() && !normalizePhone(phone)) {
      return fail(res, 400, "Enter a valid mobile number with country code, for example +923001234567.", {
        code: "INVALID_PHONE",
      });
    }
    const passwordPolicy = validatePassword(password, { email, name });
    if (!passwordPolicy.ok) {
      return fail(res, 400, passwordPolicy.message, { code: "WEAK_PASSWORD" });
    }

    const requestedRole = role || "user";
    if (!["user", "owner"].includes(requestedRole)) {
      return fail(res, 400, "Account type must be either 'user' or 'owner'.", { code: "INVALID_ROLE" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone?.trim() ? normalizePhone(phone) : null;
    const existing = await User.findOne({ email: normalizedEmail }).select("+password");

    if (existing && existing.emailVerified !== false) {
      return fail(res, 409, "An account with this email already exists. Please log in instead.", {
        code: "EMAIL_IN_USE",
      });
    }

    if (normalizedPhone) {
      const phoneOwner = await User.findOne({
        phone: normalizedPhone,
        _id: { $ne: existing?._id },
      }).select("_id emailVerified");
      if (phoneOwner && phoneOwner.emailVerified !== false) {
        return fail(res, 409, "This mobile number is already linked to another account.", {
          code: "PHONE_IN_USE",
        });
      }
    }

    const cooldown = existing ? await enforceResendCooldown(existing._id, "register") : 0;
    if (cooldown > 0) {
      res.setHeader("Retry-After", String(cooldown));
      return fail(res, 429, `Please wait ${cooldown} seconds before requesting another code.`, {
        code: "RESEND_COOLDOWN",
        retryAfter: cooldown,
      });
    }

    let user = existing;
    if (user) {
      // An unverified account may try again with corrected details.
      user.name = name.trim();
      user.phone = normalizedPhone || undefined;
      user.password = password;
      user.role = requestedRole;
      user.emailVerified = false;
      user.phoneVerified = false;
      user.ownerApproved = requestedRole === "owner" ? false : undefined;
      user.ownerApprovalStatus = requestedRole === "owner" ? "pending" : undefined;
      await user.save();
    } else {
      user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password,
        role: requestedRole,
        phone: normalizedPhone || undefined,
        emailVerified: false,
        phoneVerified: false,
        ...(requestedRole === "owner"
          ? { ownerApproved: false, ownerApprovalStatus: "pending" }
          : {}),
      });
    }

    const result = await createAndDeliverChallenge({
      user,
      purpose: "register",
      email: normalizedEmail,
      phone: normalizedPhone,
      name: user.name,
    });

    if (result.error) {
      const deliveryReason = result.delivery?.failures?.[0]?.reason || "SMTP delivery failed";
      return fail(
        res,
        503,
        `We could not send your verification code by Gmail: ${deliveryReason}. Check the SMTP settings and backend logs.`,
        { code: "OTP_DELIVERY_UNAVAILABLE" },
      );
    }

    return res.status(200).json(buildOtpPayload(result));
  } catch (error) {
    if (error.code === 11000) {
      return fail(res, 409, "An account with this email already exists.", { code: "EMAIL_IN_USE" });
    }
    return next(error);
  }
};

const verifyRegisterOtp = async (req, res, next) => {
  try {
    const { challengeId, code } = req.body || {};
    if (!challengeId || !code) {
      return fail(res, 400, "Verification code and request id are required.", { code: "MISSING_FIELDS" });
    }
    if (!/^\d{6}$/.test(String(code).trim())) {
      return fail(res, 400, "Enter the 6-digit verification code.", { code: "INVALID_CODE" });
    }

    const loaded = await loadChallenge(challengeId, "register");
    if (!loaded.challenge) {
      return fail(res, loaded.status, loaded.message, { code: "CHALLENGE_INVALID" });
    }

    return await verifyAndIssueSession({
      req,
      res,
      challenge: loaded.challenge,
      code,
      purpose: "register",
    });
  } catch (error) {
    return next(error);
  }
};

const requestLoginOtp = async (req, res, next) => {
  try {
    const { email, password, phone } = req.body || {};

    if (!email?.trim() || !password) {
      return fail(res, 400, "Email and password are required.", { code: "MISSING_FIELDS" });
    }
    if (!isValidEmail(email)) {
      return fail(res, 400, "Enter a valid email address.", { code: "INVALID_EMAIL" });
    }
    if (phone?.trim() && !normalizePhone(phone)) {
      return fail(res, 400, "Enter a valid mobile number with country code, for example +923001234567.", {
        code: "INVALID_PHONE",
      });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() })
      .select("+password +failedLoginAttempts +lockUntil");

    const now = Date.now();
    if (user?.lockUntil && user.lockUntil.getTime() > now) {
      const retryAfter = Math.ceil((user.lockUntil.getTime() - now) / 1000);
      recordSecurityEvent("ACCOUNT_LOCKED", req, { reason: "too_many_failed_attempts" });
      res.setHeader("Retry-After", String(retryAfter));
      return fail(
        res,
        429,
        `Too many failed attempts for this account. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`,
        { code: "ACCOUNT_LOCKED", retryAfter }
      );
    }

    // Always run a bcrypt comparison, even for unknown emails, so response
    // timing does not reveal whether an account exists.
    const passwordMatches = user
      ? await user.matchPassword(password)
      : await bcrypt.compare(String(password), DUMMY_PASSWORD_HASH);

    if (!user || !passwordMatches) {
      recordSecurityEvent("LOGIN_FAILED", req, { reason: "invalid_credentials" });
      if (user) {
        const attempts = Number(user.failedLoginAttempts || 0) + 1;
        if (attempts >= LOGIN_MAX_ATTEMPTS) {
          user.failedLoginAttempts = 0;
          user.lockUntil = new Date(now + LOGIN_LOCK_MINUTES * 60_000);
          recordSecurityEvent("ACCOUNT_LOCKED", req, { reason: "max_attempts_reached" });
        } else {
          user.failedLoginAttempts = attempts;
        }
        await user.save();
      }
      return fail(res, 401, "Invalid email or password.", { code: "INVALID_CREDENTIALS" });
    }

    if (user.failedLoginAttempts || user.lockUntil) {
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      await user.save();
    }

    if (user.isBlocked) {
      return fail(res, 403, "This account has been blocked. Contact support.", { code: "ACCOUNT_BLOCKED" });
    }
    if (user.emailVerified === false) {
      return fail(
        res,
        403,
        "Your account is not verified yet. Register again with the same email to receive a new verification code.",
        { code: "EMAIL_NOT_VERIFIED", email: user.email },
      );
    }

    const cooldown = await enforceResendCooldown(user._id, "login");
    if (cooldown > 0) {
      res.setHeader("Retry-After", String(cooldown));
      return fail(res, 429, `Please wait ${cooldown} seconds before requesting another code.`, {
        code: "RESEND_COOLDOWN",
        retryAfter: cooldown,
      });
    }

    const result = await createAndDeliverChallenge({
      user,
      purpose: "login",
      email: user.email,
      phone: null,
      name: user.name,
    });

    if (result.error) {
      const deliveryReason = result.delivery?.failures?.[0]?.reason || "SMTP delivery failed";
      return fail(
        res,
        503,
        `We could not send your verification code by Gmail: ${deliveryReason}. Check the SMTP settings and backend logs.`,
        { code: "OTP_DELIVERY_UNAVAILABLE" },
      );
    }

    return res.status(200).json(buildOtpPayload(result));
  } catch (error) {
    return next(error);
  }
};

const verifyLoginOtp = async (req, res, next) => {
  try {
    const { challengeId, code } = req.body || {};
    if (!challengeId || !code) {
      return fail(res, 400, "Verification code and request id are required.", { code: "MISSING_FIELDS" });
    }
    if (!/^\d{6}$/.test(String(code).trim())) {
      return fail(res, 400, "Enter the 6-digit verification code.", { code: "INVALID_CODE" });
    }

    const loaded = await loadChallenge(challengeId, "login");
    if (!loaded.challenge) {
      return fail(res, loaded.status, loaded.message, { code: "CHALLENGE_INVALID" });
    }

    return await verifyAndIssueSession({
      req,
      res,
      challenge: loaded.challenge,
      code,
      purpose: "login",
    });
  } catch (error) {
    return next(error);
  }
};

const resendOtp = async (req, res, next) => {
  try {
    const { challengeId } = req.body || {};
    if (!challengeId || !mongoose.isValidObjectId(challengeId)) {
      return fail(res, 400, "A valid verification request id is required.", { code: "CHALLENGE_INVALID" });
    }

    const challenge = await OtpChallenge.findOne({ _id: challengeId }).select("+codeHash");
    if (!challenge) {
      return fail(res, 400, "This verification request is invalid or has expired. Please start again.", {
        code: "CHALLENGE_INVALID",
      });
    }
    if (challenge.consumedAt) {
      return fail(res, 409, "This verification is already complete.", { code: "CHALLENGE_CONSUMED" });
    }
    if (challenge.resendCount >= OTP_MAX_RESENDS) {
      return fail(res, 429, "You have requested too many codes. Please start the process again.", {
        code: "RESEND_LIMIT_REACHED",
      });
    }

    const wait = Math.ceil((challenge.resendAvailableAt.getTime() - Date.now()) / 1000);
    if (wait > 0) {
      res.setHeader("Retry-After", String(wait));
      return fail(res, 429, `Please wait ${wait} seconds before requesting another code.`, {
        code: "RESEND_COOLDOWN",
        retryAfter: wait,
      });
    }

    const user = await User.findById(challenge.user);
    if (!user) {
      return fail(res, 404, "This account no longer exists.", { code: "ACCOUNT_NOT_FOUND" });
    }
    if (user.isBlocked) {
      return fail(res, 403, "This account has been blocked. Contact support.", { code: "ACCOUNT_BLOCKED" });
    }

    const code = generateOtpCode();
    const delivery = await deliverOtp({
      email: challenge.email,
      code,
      purpose: challenge.purpose,
      name: user.name,
    });

    if (!delivery.channels.includes("email")) {
      return fail(res, 503, "We could not resend your verification code. Please try again later.", {
        code: "OTP_DELIVERY_UNAVAILABLE",
      });
    }

    challenge.codeHash = hashOtp(code);
    challenge.channels = delivery.channels;
    challenge.resendCount += 1;
    challenge.attempts = 0;
    challenge.resendAvailableAt = new Date(Date.now() + OTP_RESEND_SECONDS * 1000);
    challenge.expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);
    await challenge.save();

    return res.status(200).json(buildOtpPayload({ challenge, code, delivery }));
  } catch (error) {
    return next(error);
  }
};

const requestPasswordResetOtp = async (req, res, next) => {
  try {
    const { email, phone } = req.body || {};
    const rawPhone = String(phone || "").trim();
    const normalizedPhone = rawPhone ? normalizePhone(rawPhone) : "";
    let user = null;
    let normalizedEmail = "";

    if (email !== undefined && String(email).trim()) {
      if (!isValidEmail(email)) {
        return fail(res, 400, "Enter a valid email address.", { code: "INVALID_EMAIL" });
      }
      normalizedEmail = String(email).trim().toLowerCase();
      user = await User.findOne({ email: normalizedEmail });
    } else if (rawPhone) {
      if (!normalizedPhone) {
        return fail(res, 400, "Enter a valid mobile number with country code, for example +923001234567.", {
          code: "INVALID_PHONE",
        });
      }
      user = await User.findOne({ phone: normalizedPhone });
      normalizedEmail = user?.email || "";
    } else {
      return fail(res, 400, "Enter the email address or mobile number of your account.", {
        code: "MISSING_IDENTIFIER",
      });
    }

    // Never reveal whether an account exists.
    const generic = {
      status: "SUCCESS",
      message: "If an account exists for that email or phone number, a password reset code has been sent.",
      expiresInSeconds: OTP_TTL_MINUTES * 60,
      resendAfterSeconds: OTP_RESEND_SECONDS,
    };

    if (!user || user.isBlocked || !normalizedEmail) return res.status(200).json(generic);

    const cooldown = await enforceResendCooldown(user._id, "reset");
    if (cooldown > 0) {
      return res.status(200).json({ ...generic, resendAfterSeconds: cooldown });
    }

    const result = await createAndDeliverChallenge({
      user,
      purpose: "reset",
      email: normalizedEmail,
      phone: undefined,
      name: user.name,
    });

    if (result.error) {
      const resetReason = result.delivery?.failures?.[0]?.reason || "SMTP delivery failed";
  return fail(res, 503, `We could not send the password reset email by Gmail: ${resetReason}. Check the SMTP settings and backend logs.`, {
        code: "OTP_DELIVERY_UNAVAILABLE",
      });
    }

    const payload = buildOtpPayload(result);
    return res.status(200).json({
      ...generic,
      challengeId: payload.challengeId,
      destinations: payload.destinations,
    });
  } catch (error) {
    return next(error);
  }
};

const resetPasswordWithOtp = async (req, res, next) => {
  try {
    const { challengeId, code, newPassword } = req.body || {};
    if (!challengeId || !code || !newPassword) {
      return fail(res, 400, "Verification code, request id, and new password are required.", {
        code: "MISSING_FIELDS",
      });
    }
    const passwordPolicy = validatePassword(newPassword);
    if (!passwordPolicy.ok) {
      return fail(res, 400, passwordPolicy.message, { code: "WEAK_PASSWORD" });
    }
    if (!/^\d{6}$/.test(String(code).trim())) {
      return fail(res, 400, "Enter the 6-digit verification code.", { code: "INVALID_CODE" });
    }

    const loaded = await loadChallenge(challengeId, "reset");
    if (!loaded.challenge) {
      return fail(res, loaded.status, loaded.message, { code: "CHALLENGE_INVALID" });
    }

    const claim = await claimChallengeCode(loaded.challenge, code);
    if (!claim.ok) {
      return fail(res, claim.status, claim.message, { attemptsRemaining: claim.attemptsRemaining });
    }

    const user = await User.findById(loaded.challenge.user).select("+password");
    if (!user) {
      return fail(res, 404, "This account no longer exists.", { code: "ACCOUNT_NOT_FOUND" });
    }
    if (user.isBlocked) {
      return fail(res, 403, "This account has been blocked. Contact support.", { code: "ACCOUNT_BLOCKED" });
    }

    user.password = newPassword;
    // Revoke every session issued before this reset.
    user.tokenVersion = Number(user.tokenVersion || 0) + 1;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    return res.status(200).json({
      status: "SUCCESS",
      message: "Your password has been reset. You can now log in with the new password.",
    });
  } catch (error) {
    return next(error);
  }
};

// Password-only endpoints are intentionally retired: issuing a session without
// OTP verification would bypass the second factor. Kept as explicit 410s so
// older clients fail with a clear, actionable message instead of a 404.
const registerUser = async (req, res) =>
  fail(res, 410, "Registration now requires OTP verification. Use the verification flow in the app.", {
    code: "OTP_REQUIRED",
  });

const loginUser = async (req, res) =>
  fail(res, 410, "Login now requires a mobile verification code. Use the verification flow in the app.", {
    code: "OTP_REQUIRED",
  });

const getMe = async (req, res) => {
  return res.status(200).json({
    status: "SUCCESS",
    user: publicUser(req.user),
  });
};

// POST /api/auth/logout - revokes every token issued for this account.
const logoutUser = async (req, res, next) => {
  try {
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
    return res.status(200).json({
      status: "SUCCESS",
      message: "Signed out. All sessions for this account were revoked.",
    });
  } catch (error) {
    return next(error);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const allowedFields = ["name", "phone", "email", "address", "avatar"];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== "string") {
          return res.status(400).json({
            status: "ERROR",
            message: `${field} must be a string.`,
          });
        }

        if (field === "phone") {
          const raw = req.body.phone.trim();
          const nextPhone = raw ? normalizePhone(raw) : "";
          if (raw && !nextPhone) {
            return fail(res, 400, "Enter a valid mobile number with country code, for example +923001234567.", {
              code: "INVALID_PHONE",
            });
          }
          if (nextPhone && nextPhone !== req.user.phone) {
            const phoneOwner = await User.findOne({
              phone: nextPhone,
              _id: { $ne: req.user._id },
              emailVerified: { $ne: false },
            }).select("_id");
            if (phoneOwner) {
              return fail(res, 409, "This mobile number is already linked to another account.", {
                code: "PHONE_IN_USE",
              });
            }
            req.user.phoneVerified = false;
          }
          req.user.phone = nextPhone;
          continue;
        }

        if (field === "email") {
          const nextEmail = req.body.email.trim().toLowerCase();
          if (!isValidEmail(nextEmail)) {
            return fail(res, 400, "Enter a valid email address.", { code: "INVALID_EMAIL" });
          }
          if (nextEmail !== req.user.email) {
            const emailOwner = await User.findOne({
              email: nextEmail,
              _id: { $ne: req.user._id },
            }).select("_id");
            if (emailOwner) {
              return fail(res, 409, "This email address is already registered.", {
                code: "EMAIL_IN_USE",
              });
            }
            req.user.emailVerified = false;
          }
          req.user.email = nextEmail;
          continue;
        }

        req.user[field] = req.body[field].trim();
      }
    }

    if (req.body.name !== undefined && !req.user.name.trim()) {
      return res.status(400).json({
        status: "ERROR",
        message: "Name cannot be empty.",
      });
    }

    await req.user.save();

    return res.status(200).json({
      status: "SUCCESS",
      message: "Profile updated successfully.",
      user: publicUser(req.user),
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/auth/avatar — multipart form-data with a single `avatar` image.
const uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return fail(res, 400, "Choose a profile photo to upload.");
    }
    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      "car-rental/avatars",
      req.file.mimetype
    );
    req.user.avatar = uploaded.url;
    await req.user.save();
    return res.status(200).json({
      status: "SUCCESS",
      message: "Profile photo updated.",
      user: publicUser(req.user),
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        status: "ERROR",
        message: "oldPassword and newPassword are required.",
      });
    }

    const passwordPolicy = validatePassword(newPassword, {
      email: req.user.email,
      name: req.user.name,
    });
    if (!passwordPolicy.ok) {
      return res.status(400).json({
        status: "ERROR",
        message: passwordPolicy.message,
      });
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user || !(await user.matchPassword(oldPassword))) {
      return res.status(400).json({
        status: "ERROR",
        message: "Current password is incorrect.",
      });
    }

    if (await user.matchPassword(newPassword)) {
      return res.status(400).json({
        status: "ERROR",
        message: "New password must be different from the current password.",
      });
    }

    user.password = newPassword;
    // Revoke other sessions; the caller receives a fresh token below.
    user.tokenVersion = Number(user.tokenVersion || 0) + 1;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save(); // User model's pre-save hook hashes the password.

    return res.status(200).json({
      status: "SUCCESS",
      message: "Password changed successfully. Other devices have been signed out.",
      token: generateToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    next(error);
  }
};

const oauthCookieName = "oauth_state";
const oauthCookieOptions = [
  "HttpOnly",
  "SameSite=Lax",
  "Path=/api/auth",
  "Max-Age=600",
  ...(process.env.NODE_ENV === "production" ? ["Secure"] : []),
].join("; ");

function clientUrl() {
  return (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/+$/, "");
}

function serverUrl() {
  return (process.env.SERVER_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/+$/, "");
}

function setOAuthStateCookie(res, state) {
  res.setHeader("Set-Cookie", `${oauthCookieName}=${state}; ${oauthCookieOptions}`);
}

function clearOAuthStateCookie(res) {
  res.setHeader("Set-Cookie", `${oauthCookieName}=; HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
}

function cookieValue(req, name) {
  const raw = req.headers.cookie || "";
  const match = raw.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
}

function oauthFailure(res, message) {
  clearOAuthStateCookie(res);
  return res.redirect(`${clientUrl()}/login?oauth_error=${encodeURIComponent(message)}`);
}

function createOAuthState() {
  return crypto.randomBytes(24).toString("hex");
}

function oauthCredentials(provider) {
  if (provider === "google") {
    return {
      id: process.env.GOOGLE_CLIENT_ID,
      secret: process.env.GOOGLE_CLIENT_SECRET,
      callback: `${serverUrl()}/api/auth/google/callback`,
    };
  }
  return {
    id: process.env.GITHUB_CLIENT_ID,
    secret: process.env.GITHUB_CLIENT_SECRET,
    callback: `${serverUrl()}/api/auth/github/callback`,
  };
}

function ensureOAuthConfigured(provider) {
  const credentials = oauthCredentials(provider);
  return Boolean(credentials.id && credentials.secret);
}

async function issueOAuthSession({ provider, providerId, name, email, avatar, res }) {
  if (!email || !email.includes("@")) {
    return oauthFailure(res, `Your ${provider} account must have a verified email address to sign in.`);
  }

  const normalizedEmail = email.trim().toLowerCase();
  let user = await User.findOne({ email: normalizedEmail });

  if (user?.isBlocked) {
    return oauthFailure(res, "This account has been blocked. Contact support.");
  }

  // Never allow a social provider to create or silently sign in to an administrator account.
  if (user?.role === "admin") {
    return oauthFailure(res, "Administrator accounts must use the standard login form.");
  }

  if (!user) {
    // OAuth users do not set a local password; a high-entropy random password
    // satisfies the existing schema and cannot be used as a practical login password.
    user = await User.create({
      name: (name || email.split("@")[0] || "New user").trim().slice(0, 100),
      email: normalizedEmail,
      password: crypto.randomBytes(48).toString("base64url"),
      role: "user",
      emailVerified: true,
      ...(avatar ? { avatar } : {}),
    });
  } else {
    let changed = false;
    if (avatar && !user.avatar) {
      user.avatar = avatar;
      changed = true;
    }
    // The provider already verified this address, so local email-verification
    // is not required for OAuth sign-ins.
    if (!user.emailVerified) {
      user.emailVerified = true;
      changed = true;
    }
    if (changed) await user.save();
  }

  const token = generateToken(user);
  clearOAuthStateCookie(res);
  // The callback page consumes this token immediately and removes the fragment.
  return res.redirect(`${clientUrl()}/auth/callback#token=${encodeURIComponent(token)}`);
}

export const startGoogleOAuth = (req, res) => {
  if (!ensureOAuthConfigured("google")) {
    return oauthFailure(res, "Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to backend/.env.");
  }
  const state = createOAuthState();
  setOAuthStateCookie(res, state);
  const credentials = oauthCredentials("google");
  const params = new URLSearchParams({
    client_id: credentials.id,
    redirect_uri: credentials.callback,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
};

export const finishGoogleOAuth = async (req, res, next) => {
  try {
    const state = String(req.query.state || "");
    if (!state || state !== cookieValue(req, oauthCookieName)) {
      return oauthFailure(res, "Google sign-in could not be verified. Please try again.");
    }
    if (req.query.error || !req.query.code) {
      return oauthFailure(res, "Google sign-in was cancelled or denied.");
    }

    const credentials = oauthCredentials("google");
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: String(req.query.code),
        client_id: credentials.id,
        client_secret: credentials.secret,
        redirect_uri: credentials.callback,
        grant_type: "authorization_code",
      }),
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) {
      return oauthFailure(res, "Google could not complete sign-in. Check OAuth credentials and callback URL.");
    }

    const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileResponse.json();
    if (!profileResponse.ok || !profile.email || profile.email_verified !== true) {
      return oauthFailure(res, "Google did not provide a verified email address.");
    }

    return await issueOAuthSession({
      provider: "Google",
      providerId: profile.sub,
      name: profile.name,
      email: profile.email,
      avatar: profile.picture,
      res,
    });
  } catch (error) {
    return next(error);
  }
};

export const startGitHubOAuth = (req, res) => {
  if (!ensureOAuthConfigured("github")) {
    return oauthFailure(res, "GitHub sign-in is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to backend/.env.");
  }
  const state = createOAuthState();
  setOAuthStateCookie(res, state);
  const credentials = oauthCredentials("github");
  const params = new URLSearchParams({
    client_id: credentials.id,
    redirect_uri: credentials.callback,
    scope: "read:user user:email",
    state,
  });
  return res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
};

export const finishGitHubOAuth = async (req, res, next) => {
  try {
    const state = String(req.query.state || "");
    if (!state || state !== cookieValue(req, oauthCookieName)) {
      return oauthFailure(res, "GitHub sign-in could not be verified. Please try again.");
    }
    if (req.query.error || !req.query.code) {
      return oauthFailure(res, "GitHub sign-in was cancelled or denied.");
    }

    const credentials = oauthCredentials("github");
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: credentials.id,
        client_secret: credentials.secret,
        code: String(req.query.code),
        redirect_uri: credentials.callback,
      }),
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) {
      return oauthFailure(res, "GitHub could not complete sign-in. Check OAuth credentials and callback URL.");
    }

    const headers = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "CarRentalPlatform",
    };
    const [profileResponse, emailsResponse] = await Promise.all([
      fetch("https://api.github.com/user", { headers }),
      fetch("https://api.github.com/user/emails", { headers }),
    ]);
    const profile = await profileResponse.json();
    const emails = emailsResponse.ok ? await emailsResponse.json() : [];
    const verifiedEmail = Array.isArray(emails)
      ? emails.find((item) => item.primary && item.verified)?.email
        || emails.find((item) => item.verified)?.email
      : null;

    if (!profileResponse.ok || !profile.id || !verifiedEmail) {
      return oauthFailure(res, "GitHub must provide a verified email address. Verify an email in GitHub settings and try again.");
    }

    return await issueOAuthSession({
      provider: "GitHub",
      providerId: String(profile.id),
      name: profile.name || profile.login,
      email: verifiedEmail,
      avatar: profile.avatar_url,
      res,
    });
  } catch (error) {
    return next(error);
  }
};

export {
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
};
