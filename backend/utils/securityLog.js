/**
 * In-memory security event log for the admin dashboard.
 *
 * Privacy rules: never store passwords, JWTs, OTP codes, card data, cookies or
 * request bodies. Only event type, coarse request metadata and the user id are
 * kept, and free-form details are filtered through a key allowlist.
 */

const MAX_EVENTS = 250;

const SENSITIVE_KEY = /(pass|token|secret|otp|code|cvv|card|authorization|cookie|key)/i;
const ALLOWED_DETAIL_KEYS = new Set(["reason", "role", "status", "route", "attempts", "origin", "provider"]);

const events = [];

function safeDetailValue(value) {
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "string") return value.slice(0, 120);
  return undefined;
}

function cleanDetails(details = {}) {
  const clean = {};
  for (const [key, value] of Object.entries(details)) {
    if (!ALLOWED_DETAIL_KEYS.has(key) || SENSITIVE_KEY.test(key)) continue;
    const safe = safeDetailValue(value);
    if (safe !== undefined) clean[key] = safe;
  }
  return clean;
}

export function recordSecurityEvent(type, req = null, details = {}) {
  const entry = {
    at: new Date().toISOString(),
    type: String(type || "SECURITY_EVENT").slice(0, 60),
    ip: String(req?.ip || "").slice(0, 60),
    method: String(req?.method || "").slice(0, 10),
    path: String(req?.originalUrl || req?.url || "").split("?")[0].slice(0, 160),
    userId: req?.user?._id ? String(req.user._id) : undefined,
    ...cleanDetails(details),
  };

  events.push(entry);
  if (events.length > MAX_EVENTS) events.shift();

  // Console line only contains metadata, never credentials or bodies.
  console.warn(`[security] ${entry.type} ${entry.method} ${entry.path} ip=${entry.ip}`);
  return entry;
}

/** Newest first. */
export function recentSecurityEvents(limit = 100) {
  return events.slice(-Math.max(1, Math.min(MAX_EVENTS, Number(limit) || 100))).reverse();
}
