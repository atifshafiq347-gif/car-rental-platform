/**
 * Runtime diagnostics shared by the health endpoint, the admin status
 * dashboard and the process manager.
 *
 * Nothing here ever returns environment variable values or credentials.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const REPO_ROOT = path.resolve(__dirname, "../..");
export const RUN_DIR = path.join(REPO_ROOT, ".run");
export const STARTED_AT = new Date();

const MAX_ERRORS = 20;
const errors = [];

// Redact anything that looks like a credential before it is stored or shown.
const SECRET_PATTERNS = [
  [/(mongodb(?:\+srv)?:\/\/)[^\s"']+/gi, "$1[redacted]"],
  [/(sk_(?:test|live)_)[A-Za-z0-9]+/g, "$1[redacted]"],
  [/(whsec_)[A-Za-z0-9]+/g, "$1[redacted]"],
  [/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1[redacted]"],
  [/((?:token|password|secret)=)[^&\s"']+/gi, "$1[redacted]"],
];

export function sanitizeMessage(value) {
  let text = String(value ?? "");
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    text = text.replace(pattern, replacement);
  }
  return text.slice(0, 500);
}

export function recordError(error, req) {
  errors.unshift({
    at: new Date().toISOString(),
    message: sanitizeMessage(error?.message || error),
    status: Number(error?.statusCode || error?.status || 500),
    method: req?.method || "",
    path: sanitizeMessage(String(req?.originalUrl || "").split("?")[0]),
  });
  if (errors.length > MAX_ERRORS) errors.length = MAX_ERRORS;
}

export function recentErrors() {
  return errors.slice(0, MAX_ERRORS);
}

export function lanAddresses() {
  const addresses = [];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family === "IPv4" && !entry.internal) addresses.push(entry.address);
    }
  }
  return addresses;
}

export function readRunFile(name) {
  try {
    return fs.readFileSync(path.join(RUN_DIR, name), "utf8").trim();
  } catch {
    return "";
  }
}

export function isProcessRunning(pid) {
  const numeric = Number(pid);
  if (!Number.isInteger(numeric) || numeric <= 0) return false;
  try {
    process.kill(numeric, 0);
    return true;
  } catch {
    return false;
  }
}

export function tunnelStatus() {
  const pid = Number(readRunFile("tunnel.pid")) || null;
  const running = isProcessRunning(pid);
  const hostnameFromLog = running ? detectTunnelHostname() : "";
  const savedMode = readRunFile("tunnel-mode.txt");
  return {
    running,
    pid: running ? pid : null,
    // A stale URL from a stopped tunnel must not be advertised.
    publicUrl:
      (running ? readRunFile("public-url.txt") : "") ||
      hostnameFromLog ||
      (running ? process.env.PUBLIC_URL || "" : ""),
    configuredUrl: process.env.PUBLIC_URL || "",
    mode:
      savedMode ||
      (process.env.CLOUDFLARE_TUNNEL_TOKEN
        ? "named-token"
        : process.env.CLOUDFLARE_TUNNEL_NAME
          ? "named"
          : "quick"),
  };
}

/**
 * A named tunnel receives its ingress config from the dashboard. cloudflared
 * logs it when it changes, so the dashboard can show the public hostname even
 * if it was added after the tunnel started.
 */
function detectTunnelHostname() {
  try {
    const log = ["tunnel.err.log", "tunnel.out.log"]
      .map((name) => fs.readFileSync(path.join(RUN_DIR, name), "utf8"))
      .join("\n");
    const match = log.match(/hostname\\?"\s*:\s*\\?"([a-z0-9.-]+\.[a-z]{2,})/i);
    return match ? `https://${match[1]}` : "";
  } catch {
    return "";
  }
}

const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

export function databaseStatus() {
  return {
    state: DB_STATES[mongoose.connection.readyState] || "unknown",
    name: mongoose.connection.name || "",
    host: mongoose.connection.host || "",
  };
}

export function memoryUsage() {
  const usage = process.memoryUsage();
  const mb = (bytes) => Math.round((bytes / 1024 / 1024) * 10) / 10;
  return {
    rssMB: mb(usage.rss),
    heapUsedMB: mb(usage.heapUsed),
    heapTotalMB: mb(usage.heapTotal),
  };
}

export function uptimeSeconds() {
  return Math.round(process.uptime());
}

export function serverOrigin(scheme, port) {
  return (
    process.env.PUBLIC_URL?.replace(/\/+$/, "") ||
    `${scheme}://localhost:${port}`
  );
}
