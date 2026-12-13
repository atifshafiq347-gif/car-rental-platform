import helmet from "helmet";

/**
 * Central HTTP hardening for the API and the optionally served React build.
 *
 * The app is a MERN platform with Socket.IO, Stripe (checkout + webhook),
 * Leaflet/OpenStreetMap tiles and Cloudinary images. The CSP below allows those
 * origins while keeping everything else locked to 'self'.
 */

const isProduction = () => process.env.NODE_ENV === "production";

const contentSecurityPolicyDirectives = {
  defaultSrc: ["'self'"],
  baseUri: ["'self'"],
  connectSrc: ["'self'", "https:", "wss:"],
  fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
  formAction: ["'self'"],
  frameAncestors: ["'none'"],
  frameSrc: ["https://js.stripe.com", "https://hooks.stripe.com"],
  imgSrc: ["'self'", "data:", "blob:", "https:"],
  manifestSrc: ["'self'"],
  mediaSrc: ["'self'", "blob:"],
  objectSrc: ["'none'"],
  scriptSrc: ["'self'", "https://js.stripe.com"],
  styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  workerSrc: ["'self'", "blob:"],
};

const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: contentSecurityPolicyDirectives,
  },
  // The API is consumed by a separately deployed frontend (Vercel), so
  // cross-origin resource sharing must stay possible where CORS allows it.
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginEmbedderPolicy: false,
  frameguard: { action: "sameorigin" },
  hsts: false,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
});

/**
 * Helmet handles the standard header set. HSTS is set separately so it is only
 * emitted over HTTPS (sending it on a plain-HTTP LAN would be ignored anyway,
 * but this keeps the behaviour explicit and avoids locking a trusted LAN host
 * into HTTPS before its certificate is ready).
 */
export const securityHeaders = (req, res, next) => {
  helmetMiddleware(req, res, () => {
    res.setHeader(
      "Permissions-Policy",
      "camera=(self), geolocation=(self), microphone=(), payment=(self), usb=()"
    );

    const forwardedProto = String(req.headers["x-forwarded-proto"] || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    if (req.secure || forwardedProto === "https") {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }

    next();
  });
};

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_SANITIZE_DEPTH = 8;

function sanitizeValue(value, depth = 0) {
  if (depth > MAX_SANITIZE_DEPTH) return undefined;

  if (typeof value === "string") {
    // Remove NUL bytes and control characters (keep tab/newline/CR for text).
    return value
      .replace(/\0/g, "")
      .replace(/[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }

  if (value && typeof value === "object") {
    // Stripe's webhook body is a Buffer and must reach the signature check intact.
    if (Buffer.isBuffer(value)) return value;

    const clean = {};
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      // Drop MongoDB operators ($gt, $ne, ...) and dotted paths that allow
      // query/operator injection when a request object is used in a query.
      if (key.startsWith("$") || key.includes(".")) continue;
      const sanitized = sanitizeValue(item, depth + 1);
      if (sanitized !== undefined) clean[key] = sanitized;
    }
    return clean;
  }

  return value;
}

function replaceInPlace(target, clean) {
  for (const key of Object.keys(target)) delete target[key];
  Object.assign(target, clean);
}

/**
 * NoSQL-injection and prototype-pollution protection for every request part.
 * Body/params are mutated in place; Express 5 exposes `query` as a getter, so a
 * sanitized value is defined on the request object itself.
 */
export const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    const clean = sanitizeValue(req.body);
    if (clean && typeof clean === "object") replaceInPlace(req.body, clean);
  }

  if (req.params && typeof req.params === "object") {
    const clean = sanitizeValue(req.params) || {};
    replaceInPlace(req.params, clean);
  }

  if (req.query && typeof req.query === "object") {
    const clean = sanitizeValue(req.query) || {};
    // HTTP parameter pollution: repeated keys become arrays in Express.
    // Keep the last value, matching the common "last one wins" policy.
    for (const [key, value] of Object.entries(clean)) {
      if (Array.isArray(value)) clean[key] = value[value.length - 1];
    }
    Object.defineProperty(req, "query", {
      value: clean,
      writable: true,
      configurable: true,
      enumerable: true,
    });
  }

  next();
};

/** API responses can contain personal data; never let a proxy or browser cache them. */
export const noStoreApi = (req, res, next) => {
  if (req.path.startsWith("/api")) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Pragma", "no-cache");
  }
  next();
};

/**
 * Optional HTTPS enforcement (FORCE_HTTPS=true) for public deployments behind
 * a TLS-terminating proxy. Off by default so plain-HTTP LAN hosting keeps working.
 */
export const httpsRedirect = (req, res, next) => {
  if (process.env.FORCE_HTTPS !== "true" || req.secure) return next();
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (forwardedProto === "https") return next();
  if (req.method === "GET" || req.method === "HEAD") {
    const host = req.headers.host;
    if (!host) return next();
    return res.redirect(308, `https://${host}${req.originalUrl}`);
  }
  return res.status(403).json({
    status: "ERROR",
    code: "HTTPS_REQUIRED",
    message: "This request must be sent over HTTPS.",
  });
};

export { isProduction };
