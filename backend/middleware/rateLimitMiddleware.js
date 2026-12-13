import { rateLimit as expressRateLimit } from "express-rate-limit";
import { recordSecurityEvent } from "../utils/securityLog.js";

/**
 * Rate limiting for the API.
 *
 * `globalApiLimiter` and `authLimiter` use express-rate-limit, which understands
 * Express' `trust proxy` setting and normalises IPv6 addresses correctly.
 * The small `rateLimit()` helper is kept for narrow, per-feature scopes
 * (OTP delivery, chat sends, pickup-code attempts, ...) where the limit is
 * keyed by both client and a request identity.
 */

const isProduction = () => process.env.NODE_ENV === "production";

function clientIp(req) {
  // req.ip already honours the configured trust proxy; never read
  // X-Forwarded-For manually or a direct client could spoof the key.
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function limiterResponse(res, retryAfter, message) {
  res.setHeader("Retry-After", String(retryAfter));
  return res.status(429).json({
    status: "ERROR",
    code: "RATE_LIMITED",
    message,
    retryAfter,
  });
}

function rateLimitHandler(scope) {
  return (req, res) => {
    recordSecurityEvent("RATE_LIMIT_EXCEEDED", req, { route: scope });
    const retryAfter = Number(res.getHeader("Retry-After")) || 60;
    return limiterResponse(res, retryAfter, "Too many requests. Please slow down and try again later.");
  };
}

const buckets = new Map();

export function rateLimit({ windowMs = 10 * 60 * 1000, max = 12, scope = "otp" } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const identity = String(req.body?.email || req.body?.challengeId || "").trim().toLowerCase();
    const key = `${scope}:${clientIp(req)}:${identity}`;
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      recordSecurityEvent("RATE_LIMIT_EXCEEDED", req, { route: scope });
      return limiterResponse(res, retryAfter, `Too many requests. Try again in ${retryAfter} seconds.`);
    }

    return next();
  };
}

// Coarse protection for every API route (health checks are exempt so uptime
// monitors do not exhaust the budget).
export const globalApiLimiter = expressRateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_MAX) || 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => req.path === "/health" || req.path.startsWith("/payments/webhook"),
  handler: rateLimitHandler("global"),
  message: {
    status: "ERROR",
    code: "RATE_LIMITED",
    message: "Too many requests from this address. Please slow down and try again later.",
  },
});

// Login/registration/password-reset endpoints get a much tighter budget to
// slow credential stuffing. Per-account lockout lives in the auth controller.
export const authLimiter = expressRateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT_MAX) || 25,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("auth"),
  message: {
    status: "ERROR",
    code: "RATE_LIMITED",
    message: "Too many authentication attempts. Please wait a few minutes and try again.",
  },
});

// Uploads are CPU/bandwidth heavy; keep a separate, moderate budget.
export const uploadLimiter = expressRateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.UPLOAD_RATE_LIMIT_MAX) || 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("upload"),
  message: {
    status: "ERROR",
    code: "RATE_LIMITED",
    message: "Too many uploads. Please try again later.",
  },
});

// Periodically drop expired buckets so the map does not grow forever.
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, 5 * 60 * 1000);
cleanup.unref?.();

export { isProduction };
