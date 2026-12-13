#!/usr/bin/env node
/**
 * DriveEasy host process manager.
 *
 * One implementation used by start-server.bat, stop-server.bat,
 * start-tunnel.bat, check-server.bat, build-production.bat and the equivalent
 * shell scripts.
 *
 * Commands:
 *   start   [--tunnel] [--build]   start the backend (and optionally tunnel)
 *   stop                          stop only processes started by this manager
 *   restart [--tunnel]            graceful stop, then start
 *   status                        server, tunnel, health and URLs
 *   tunnel                        start the Cloudflare tunnel
 *   build                         production frontend build
 *
 * PID files live in <repo>/.run so this never touches unrelated processes.
 */
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const BACKEND = path.join(ROOT, "backend");
const FRONTEND = path.join(ROOT, "frontend");
const RUN_DIR = path.join(ROOT, ".run");
const LOGS = {
  serverOut: path.join(RUN_DIR, "server.out.log"),
  serverErr: path.join(RUN_DIR, "server.err.log"),
  tunnelOut: path.join(RUN_DIR, "tunnel.out.log"),
  tunnelErr: path.join(RUN_DIR, "tunnel.err.log"),
};
const FILES = {
  serverPid: path.join(RUN_DIR, "server.pid"),
  tunnelPid: path.join(RUN_DIR, "tunnel.pid"),
  publicUrl: path.join(RUN_DIR, "public-url.txt"),
  shutdown: path.join(RUN_DIR, "shutdown-request"),
  tunnelMode: path.join(RUN_DIR, "tunnel-mode.txt"),
};

const isWindows = process.platform === "win32";
dotenv.config({ path: path.join(BACKEND, ".env"), quiet: true });

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || "0.0.0.0";
const localUrl = `http://127.0.0.1:${PORT}`;
const args = process.argv.slice(2);
const command = args[0] || "status";
const hasFlag = (flag) => args.includes(flag);

const say = (message = "") => console.log(message);
const fail = (message) => {
  console.error(`ERROR: ${message}`);
  process.exitCode = 1;
};

function ensureRunDir() {
  fs.mkdirSync(RUN_DIR, { recursive: true });
}

function readPid(file) {
  try {
    const pid = Number(fs.readFileSync(file, "utf8").trim());
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

function isRunning(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function removeIfExists(file) {
  try {
    fs.rmSync(file, { force: true });
  } catch {
    /* ignore */
  }
}

function lanAddresses() {
  const addresses = [];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family === "IPv4" && !entry.internal) addresses.push(entry.address);
    }
  }
  return addresses;
}

function printUrls() {
  say(`  Local:    ${localUrl}`);
  for (const address of lanAddresses()) {
    say(`  Wi-Fi:    http://${address}:${PORT}  (same network only)`);
  }
  const publicUrl = readPublicUrl();
  say(`  Public:   ${publicUrl || "not available (start the tunnel)"}`);
}

function readPublicUrl() {
  try {
    return fs.readFileSync(FILES.publicUrl, "utf8").trim();
  } catch {
    return "";
  }
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(false));
    probe.once("listening", () => probe.close(() => resolve(true)));
    probe.listen(port, "0.0.0.0");
  });
}

async function waitForHealth(timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${localUrl}/api/health`, { signal: AbortSignal.timeout(2500) });
      if (response.ok || response.status === 503) return await response.json();
    } catch {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return null;
}

async function checkMongo() {
  if (!process.env.MONGODB_URI) return { ok: false, reason: "MONGODB_URI is missing in backend/.env" };
  try {
    const { default: mongoose } = await import("mongoose");
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await mongoose.connection.close(false);
    return { ok: true };
  } catch (error) {
    // Never echo the URI: it can contain credentials.
    return { ok: false, reason: error.message?.replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, "mongodb://[redacted]") };
  }
}

function newestMtime(directory) {
  let newest = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (["node_modules", "dist"].includes(entry.name)) continue;
        walk(full);
      } else {
        newest = Math.max(newest, fs.statSync(full).mtimeMs);
      }
    }
  };
  if (fs.existsSync(directory)) walk(directory);
  return newest;
}

function needsBuild() {
  const index = path.join(FRONTEND, "dist", "index.html");
  if (!fs.existsSync(index)) return true;
  const builtAt = fs.statSync(index).mtimeMs;
  const sourceAt = Math.max(
    newestMtime(path.join(FRONTEND, "src")),
    fs.existsSync(path.join(FRONTEND, "index.html")) ? fs.statSync(path.join(FRONTEND, "index.html")).mtimeMs : 0
  );
  return sourceAt > builtAt;
}

function buildFrontend(force = false) {
  if (!force && !needsBuild()) {
    say("Frontend build is up to date.");
    return true;
  }
  say("Building the production frontend…");
  const result = spawnSync("npm", ["run", "build"], {
    cwd: FRONTEND,
    stdio: "inherit",
    shell: isWindows,
  });
  if (result.status !== 0) {
    fail("frontend build failed.");
    return false;
  }
  say("Frontend build complete.");
  return true;
}

function spawnManaged({ command: bin, commandArgs, logOut, logErr, env, cwd }) {
  ensureRunDir();
  const out = fs.openSync(logOut, "a");
  const err = fs.openSync(logErr, "a");
  const child = spawn(bin, commandArgs, {
    cwd,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ["ignore", out, err],
    windowsHide: true,
  });
  child.unref();
  fs.closeSync(out);
  fs.closeSync(err);
  return child;
}

async function startServer({ tunnel = false, forceBuild = false } = {}) {
  ensureRunDir();
  const existing = readPid(FILES.serverPid);
  if (isRunning(existing)) {
    say(`Server already running (PID ${existing}). Not starting a duplicate.`);
    printUrls();
    if (tunnel) await startTunnel();
    return;
  }
  removeIfExists(FILES.serverPid);

  if (!fs.existsSync(path.join(BACKEND, ".env"))) {
    fail("backend/.env is missing. Copy backend/.env.example to backend/.env and fill it in.");
    return;
  }
  if (!process.env.MONGODB_URI) {
    fail("MONGODB_URI is missing in backend/.env.");
    return;
  }
  if (!(await isPortFree(PORT))) {
    fail(`port ${PORT} is already in use. Stop the other process (or change PORT in backend/.env).`);
    return;
  }
  say("Checking MongoDB connectivity…");
  const mongo = await checkMongo();
  if (!mongo.ok) {
    fail(`MongoDB is not reachable: ${mongo.reason}`);
    return;
  }
  say("MongoDB is reachable.");

  if (!buildFrontend(forceBuild)) return;

  say("Starting the backend…");
  const child = spawnManaged({
    command: process.execPath,
    commandArgs: ["server.js"],
    logOut: LOGS.serverOut,
    logErr: LOGS.serverErr,
    cwd: BACKEND,
  });
  fs.writeFileSync(FILES.serverPid, String(child.pid));

  const health = await waitForHealth();
  if (!health) {
    fail(`the server did not become healthy. See ${path.relative(ROOT, LOGS.serverErr)}`);
    return;
  }
  say(`Server is up (PID ${child.pid}, database ${health.database}).`);
  printUrls();
  if (tunnel) await startTunnel();
}

function findCloudflared() {
  const finder = isWindows ? "where.exe" : "which";
  const result = spawnSync(finder, ["cloudflared"], { encoding: "utf8" });
  if (result.status === 0) return result.stdout.split(/\r?\n/)[0].trim();
  // winget installs cloudflared but a shell opened before the install has a
  // stale PATH. Check the standard locations before giving up.
  if (isWindows) {
    const candidates = [
      path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "cloudflared", "cloudflared.exe"),
      path.join(process.env.ProgramFiles || "C:\\Program Files", "cloudflared", "cloudflared.exe"),
      path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Links", "cloudflared.exe"),
    ];
    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) return candidate;
    }
  }
  return "";
}

async function startTunnel() {
  ensureRunDir();
  const existing = readPid(FILES.tunnelPid);
  if (isRunning(existing)) {
    say(`Tunnel already running (PID ${existing}). Not starting a duplicate.`);
    say(`  Public URL: ${readPublicUrl() || "starting…"}`);
    return;
  }
  removeIfExists(FILES.tunnelPid);
  removeIfExists(FILES.publicUrl);

  if (hasFlag("--ssh")) return startSshTunnel();

  const cloudflared = findCloudflared();
  if (!cloudflared) {
    fail(
      "cloudflared is not installed. Install it once on the host:\n" +
        "  winget install Cloudflare.cloudflared\n" +
        "or download it from https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
    );
    return;
  }

  // --quick forces a temporary trycloudflare.com URL even when a named
  // tunnel token is configured (useful when no domain is available).
  const forceQuick = hasFlag("--quick");
  const token = forceQuick ? "" : process.env.CLOUDFLARE_TUNNEL_TOKEN;
  const name = forceQuick ? "" : process.env.CLOUDFLARE_TUNNEL_NAME;
  const tunnelArgs = ["tunnel", "--no-autoupdate"];
  const env = {};
  if (token) {
    // Passed via the environment so it never appears in the process list.
    env.TUNNEL_TOKEN = token;
    tunnelArgs.push("run");
  } else if (name) {
    tunnelArgs.push("run", name);
  } else {
    tunnelArgs.push("--url", `http://127.0.0.1:${PORT}`);
  }

  say(`Starting Cloudflare tunnel (${token ? "named (token)" : name ? `named (${name})` : "quick"})…`);
  fs.writeFileSync(FILES.tunnelMode, token ? "named-token" : name ? "named" : "quick");
  // Tunnel logs are truncated per run so a stale URL from a previous tunnel is
  // never mistaken for the current one.
  fs.writeFileSync(LOGS.tunnelOut, "");
  fs.writeFileSync(LOGS.tunnelErr, "");
  const child = spawnManaged({
    command: cloudflared,
    commandArgs: tunnelArgs,
    logOut: LOGS.tunnelOut,
    logErr: LOGS.tunnelErr,
    env,
    cwd: ROOT,
  });
  fs.writeFileSync(FILES.tunnelPid, String(child.pid));

  // Named tunnels publish their hostname in the dashboard config; quick
  // tunnels print a random URL shortly after start.
  const named = Boolean(token || name);
  const configured = process.env.PUBLIC_URL?.replace(/\/+$/, "");
  const startedAt = Date.now();
  const deadline = startedAt + 30_000;
  let tunnelFailed = "";
  let registered = false;
  while (!readPublicUrl() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const log = [LOGS.tunnelOut, LOGS.tunnelErr]
      .map((file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : ""))
      .join("\n");
    // api.trycloudflare.com is the provisioning API, not a tunnel URL.
    const quickMatch = log.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/i);
    if (quickMatch) {
      fs.writeFileSync(FILES.publicUrl, quickMatch[0]);
      break;
    }
    if (named) {
      const hostMatch = log.match(/hostname\\?"\s*:\s*\\?"([a-z0-9.-]+\.[a-z]{2,})/i);
      if (hostMatch) {
        fs.writeFileSync(FILES.publicUrl, `https://${hostMatch[1]}`);
        break;
      }
      if (/Registered tunnel connection/i.test(log)) registered = true;
      if (/Invalid tunnel secret|Unauthorized/i.test(log)) {
        tunnelFailed = "Cloudflare rejected the tunnel token (invalid tunnel secret).";
        break;
      }
      // Connected, but the dashboard config does not expose a hostname yet.
      if (registered && Date.now() - startedAt > 12_000) break;
    }
    if (/failed to request quick Tunnel/i.test(log)) {
      tunnelFailed = "Cloudflare refused the quick tunnel request.";
      break;
    }
    if (!isRunning(child.pid)) {
      tunnelFailed = "cloudflared exited before publishing a URL.";
      break;
    }
  }

  let publicUrl = readPublicUrl();
  if (!publicUrl && named && configured && isRunning(child.pid)) {
    fs.writeFileSync(FILES.publicUrl, configured);
    publicUrl = configured;
  }
  if (publicUrl) {
    say(`Tunnel is up: ${publicUrl}`);
  } else if (named && isRunning(child.pid)) {
    say(`Tunnel is running (PID ${child.pid}) but no public hostname was detected.`);
    say("Add a public hostname to the tunnel in the Cloudflare dashboard or set PUBLIC_URL in backend/.env.");
  } else {
    try {
      if (isRunning(child.pid)) process.kill(child.pid);
    } catch {
      /* already gone */
    }
    removeIfExists(FILES.tunnelPid);
    removeIfExists(FILES.publicUrl);
    fail(
      `${tunnelFailed || "No tunnel URL was detected within 30 seconds."} ` +
        `Check ${path.relative(ROOT, LOGS.tunnelErr)} and retry start-tunnel.bat.`
    );
  }
}

function findSsh() {
  const finder = isWindows ? "where.exe" : "which";
  const result = spawnSync(finder, ["ssh"], { encoding: "utf8" });
  if (result.status === 0) return result.stdout.split(/\r?\n/)[0].trim();
  if (isWindows) {
    const candidate = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "OpenSSH", "ssh.exe");
    if (fs.existsSync(candidate)) return candidate;
  }
  return "";
}

/**
 * No-domain fallback: serveo.net over the built-in OpenSSH client. It needs no
 * account and no installation, but the hostname is temporary, a browser
 * warning page may appear, and it is not a production service. Cloudflare
 * Tunnel is used whenever a domain exists.
 */
async function startSshTunnel() {
  const ssh = findSsh();
  if (!ssh) {
    fail("OpenSSH client not found. Install it from Windows Optional Features, or use Cloudflare Tunnel.");
    return;
  }
  say("Starting SSH fallback tunnel (serveo.net, no account needed)…");
  fs.writeFileSync(LOGS.tunnelOut, "");
  fs.writeFileSync(LOGS.tunnelErr, "");
  fs.writeFileSync(FILES.tunnelMode, "ssh");
  const child = spawnManaged({
    command: ssh,
    commandArgs: [
      "-o", "StrictHostKeyChecking=accept-new",
      "-o", "ServerAliveInterval=30",
      "-o", "ExitOnForwardFailure=yes",
      "-R", `80:127.0.0.1:${PORT}`,
      "serveo.net",
    ],
    logOut: LOGS.tunnelOut,
    logErr: LOGS.tunnelErr,
    env: {},
    cwd: ROOT,
  });
  fs.writeFileSync(FILES.tunnelPid, String(child.pid));

  const deadline = Date.now() + 40_000;
  while (!readPublicUrl() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const log = [LOGS.tunnelOut, LOGS.tunnelErr]
      .map((file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : ""))
      .join("\n");
    const match = log.match(/https:\/\/[a-z0-9-]+\.serveousercontent\.com/i);
    if (match) {
      fs.writeFileSync(FILES.publicUrl, match[0]);
      break;
    }
    if (!isRunning(child.pid)) break;
  }

  if (readPublicUrl()) {
    say(`Tunnel is up: ${readPublicUrl()}`);
    say("This fallback URL is temporary and not a production service. Cloudflare Tunnel is preferred.");
  } else {
    try {
      if (isRunning(child.pid)) process.kill(child.pid);
    } catch {
      /* already gone */
    }
    removeIfExists(FILES.tunnelPid);
    removeIfExists(FILES.publicUrl);
    removeIfExists(FILES.tunnelMode);
    fail(`The SSH tunnel did not publish a URL. Check ${path.relative(ROOT, LOGS.tunnelErr)}.`);
  }
}

async function stopServer() {
  const pid = readPid(FILES.serverPid);
  if (!isRunning(pid)) {
    removeIfExists(FILES.serverPid);
    say("Server is not running under this manager.");
    return;
  }
  ensureRunDir();
  say(`Stopping the server (PID ${pid}) gracefully…`);
  // Windows cannot deliver SIGTERM to a detached process; the server watches
  // this file and shuts down cleanly on every platform.
  fs.writeFileSync(FILES.shutdown, "1");
  const deadline = Date.now() + 12_000;
  while (Date.now() < deadline && isRunning(pid)) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (isRunning(pid)) {
    say("Graceful shutdown timed out; terminating the managed process.");
    try {
      process.kill(pid);
    } catch {
      /* already gone */
    }
  }
  removeIfExists(FILES.shutdown);
  removeIfExists(FILES.serverPid);
  say("Server stopped.");
}

function stopTunnel() {
  const pid = readPid(FILES.tunnelPid);
  if (!isRunning(pid)) {
    removeIfExists(FILES.tunnelPid);
    removeIfExists(FILES.publicUrl);
    removeIfExists(FILES.tunnelMode);
    say("Tunnel is not running under this manager.");
    return;
  }
  try {
    process.kill(pid);
  } catch {
    /* already gone */
  }
  removeIfExists(FILES.tunnelPid);
  removeIfExists(FILES.publicUrl);
  removeIfExists(FILES.tunnelMode);
  say(`Tunnel stopped (PID ${pid}).`);
}

async function status() {
  const serverPid = readPid(FILES.serverPid);
  const tunnelPid = readPid(FILES.tunnelPid);
  say("DriveEasy host status");
  say("--------------------");
  say(`  Backend:  ${isRunning(serverPid) ? `running (PID ${serverPid})` : "stopped"}`);
  say(`  Tunnel:   ${isRunning(tunnelPid) ? `running (PID ${tunnelPid})` : "stopped"}`);
  say(`  Public:   ${readPublicUrl() || process.env.PUBLIC_URL || "not available"}`);
  printUrls();
  try {
    const response = await fetch(`${localUrl}/api/health`, { signal: AbortSignal.timeout(3000) });
    const health = await response.json();
    say(`  Health:   ${response.status} ${JSON.stringify(health)}`);
  } catch {
    say("  Health:   unreachable");
  }
  const mongo = await checkMongo();
  say(`  MongoDB:  ${mongo.ok ? "reachable" : `unreachable (${mongo.reason})`}`);
}

async function main() {
  switch (command) {
    case "start":
      await startServer({ tunnel: hasFlag("--tunnel"), forceBuild: hasFlag("--build") });
      break;
    case "stop":
      await stopServer();
      stopTunnel();
      break;
    case "restart":
      // The tunnel is independent of the backend process and is kept alive;
      // pass --tunnel to start one if it is not already running.
      await stopServer();
      await startServer({ tunnel: hasFlag("--tunnel"), forceBuild: hasFlag("--build") });
      break;
    case "status":
      await status();
      break;
    case "tunnel":
      await startTunnel();
      break;
    case "tunnel-stop":
      stopTunnel();
      break;
    case "build":
      buildFrontend(true);
      break;
    default:
      fail(`unknown command "${command}". Use start, stop, restart, status, tunnel or build.`);
  }
}

main().catch((error) => {
  fail(error.message);
});
