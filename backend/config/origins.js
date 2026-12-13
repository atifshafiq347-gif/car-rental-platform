/**
 * Origin policy for HTTP CORS and Socket.IO.
 *
 * The platform is designed to run on a trusted local network, so private LAN
 * origins are allowed in addition to explicitly configured origins. Public
 * origins are never allowed unless listed in CLIENT_URL / ALLOWED_ORIGINS /
 * PUBLIC_URL (or the active quick-tunnel URL).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CONFIG_DIR = path.dirname(fileURLToPath(import.meta.url));
const QUICK_TUNNEL_URL_FILE = path.resolve(CONFIG_DIR, "../../.run/public-url.txt");

const PRIVATE_HOST =
  /^(localhost|127\.0\.0\.1|::1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/i;

export function parseOrigin(value) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function configuredOrigins() {
  const values = [
    process.env.CLIENT_URL,
    ...(process.env.ALLOWED_ORIGINS || "").split(","),
    process.env.SERVER_URL,
    process.env.PUBLIC_URL,
  ];
  // A quick tunnel's URL is only known at runtime; the manager writes it here.
  try {
    const quickTunnelUrl = fs.readFileSync(QUICK_TUNNEL_URL_FILE, "utf8").trim();
    if (quickTunnelUrl) values.push(quickTunnelUrl);
  } catch {
    // No tunnel has been started.
  }
  return [...new Set(values.map(parseOrigin).filter(Boolean))];
}

export function isPrivateLanOrigin(origin) {
  try {
    const { hostname } = new URL(origin);
    return PRIVATE_HOST.test(hostname);
  } catch {
    return false;
  }
}

export function isOriginAllowed(origin) {
  // Non-browser clients (mobile apps, curl, same-origin GETs) send no Origin.
  if (!origin) return true;
  if (configuredOrigins().includes(origin)) return true;
  // Private-LAN origins are convenient for local development, but a public
  // deployment should not trust every 192.168.x origin by default.
  const lanDefault = process.env.NODE_ENV === "production" ? "false" : "true";
  const allowLan = String(process.env.ALLOW_LAN_ORIGINS ?? lanDefault).toLowerCase() !== "false";
  return allowLan && isPrivateLanOrigin(origin);
}

export function corsOrigin(origin, callback) {
  if (isOriginAllowed(origin)) return callback(null, true);
  // A disallowed cross-origin caller simply gets no CORS headers, so the
  // browser blocks the response. Returning an error here would turn ordinary
  // same-origin POSTs (public tunnel URL, proxies) into 500s, because browsers
  // attach an Origin header to POST requests even on the same origin.
  return callback(null, false);
}
