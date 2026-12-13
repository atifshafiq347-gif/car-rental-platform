/**
 * Startup configuration checks.
 *
 * Weak or placeholder secrets are the most common way a deployed API gets
 * compromised, so production refuses to boot with them. Development only warns
 * (unit tests import modules directly and never run the server).
 */

const PLACEHOLDER = /(replace[_-]?with|change[_-]?me|your[_-]|example|placeholder|secret123)/i;

const WEAK_JWT_DEFAULTS = new Set([
  "secret",
  "jwt_secret",
  "supersecret",
  "mysecret",
  "driveeasy",
  "driveeasy-secret",
]);

function checkSecret(name, value, { minLength = 32, requiredInProd = true } = {}) {
  const errors = [];
  const warnings = [];
  const secret = String(value || "");

  if (!secret) {
    if (requiredInProd) errors.push(`${name} is required.`);
    else warnings.push(`${name} is not set.`);
    return { errors, warnings };
  }

  if (PLACEHOLDER.test(secret)) {
    errors.push(`${name} still contains a placeholder value from .env.example.`);
  }
  if (WEAK_JWT_DEFAULTS.has(secret.toLowerCase())) {
    errors.push(`${name} is a well-known weak value. Generate a random secret.`);
  }
  if (secret.length < minLength) {
    errors.push(`${name} must be at least ${minLength} characters long.`);
  }

  return { errors, warnings };
}

export function validateEnv({ exit = true } = {}) {
  const production = process.env.NODE_ENV === "production";
  const errors = [];
  const warnings = [];

  const jwt = checkSecret("JWT_SECRET", process.env.JWT_SECRET);
  errors.push(...jwt.errors);

  const otp = checkSecret("OTP_SECRET", process.env.OTP_SECRET, { requiredInProd: false });
  // OTP_SECRET falls back to JWT_SECRET at runtime; in development a warning is
  // enough, but production must not hash OTP codes with a placeholder secret.
  warnings.push(...otp.warnings);
  if (production) errors.push(...otp.errors);
  else warnings.push(...otp.errors);

  if (!process.env.MONGODB_URI) {
    errors.push("MONGODB_URI is required.");
  } else if (production && /(127\.0\.0\.1|localhost)/.test(process.env.MONGODB_URI)) {
    warnings.push("MONGODB_URI points at localhost. Make sure the database is reachable from this deployment.");
  }

  if (production) {
    const hasOrigin =
      process.env.CLIENT_URL || process.env.ALLOWED_ORIGINS || process.env.PUBLIC_URL || process.env.SERVER_URL;
    if (!hasOrigin) {
      warnings.push("No CLIENT_URL/ALLOWED_ORIGINS/PUBLIC_URL configured: only same-origin and (if enabled) LAN origins will be accepted by CORS.");
    }
    if (String(process.env.ALLOW_LAN_ORIGINS || "").toLowerCase() === "true") {
      warnings.push("ALLOW_LAN_ORIGINS=true in production: only do this when hosting on a trusted private network.");
    }
    if (process.env.TRUST_PROXY && Number(process.env.TRUST_PROXY) === 0) {
      warnings.push("TRUST_PROXY=0 behind a reverse proxy makes every client share the proxy's IP (rate limits become global).");
    }
  }

  if (process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_WEBHOOK_SECRET) {
    warnings.push("STRIPE_SECRET_KEY is set but STRIPE_WEBHOOK_SECRET is missing: payment webhooks will be rejected.");
  }

  for (const warning of warnings) console.warn(`[security] ${warning}`);

  if (errors.length) {
    for (const error of errors) console.error(`[security] ${error}`);
    if (production || exit) {
      console.error("[security] Refusing to start with an insecure configuration.");
      if (exit) process.exit(1);
      throw new Error(`Insecure configuration: ${errors.join(" ")}`);
    }
  } else if (production) {
    console.log("[security] Environment configuration passed production checks.");
  }

  return { errors, warnings };
}
