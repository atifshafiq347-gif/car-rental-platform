const buckets = new Map();

function clientKey(req, scope) {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = String(forwarded ? forwarded.split(",")[0] : req.ip || "unknown").trim();
  const identity = String(req.body?.email || req.body?.challengeId || "").trim().toLowerCase();
  return `${scope}:${ip}:${identity}`;
}

/**
 * Small in-memory limiter for OTP delivery. A production deployment with more
 * than one backend instance should replace this with a shared store (Redis),
 * but this prevents casual enumeration and message-spam abuse locally.
 */
export function rateLimit({ windowMs = 10 * 60 * 1000, max = 12, scope = "otp" } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const key = clientKey(req, scope);
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfter));
      return res.status(429).json({
        status: "ERROR",
        code: "RATE_LIMITED",
        message: `Too many verification requests. Try again in ${retryAfter} seconds.`,
        retryAfter,
      });
    }

    return next();
  };
}

// Periodically drop expired buckets so the map does not grow forever.
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, 5 * 60 * 1000);
cleanup.unref?.();
