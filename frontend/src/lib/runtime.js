/**
 * Runtime network configuration.
 *
 * The same build runs on localhost, on a phone using the host laptop's LAN IP,
 * and behind a public HTTPS tunnel. Hardcoding localhost breaks every other
 * device, so the server origin is derived from the page address unless the
 * configured URL points somewhere non-local on purpose.
 */

const isBrowser = typeof window !== "undefined";
const LOOPBACK_HOSTS = ["localhost", "127.0.0.1"];
const DEV_SERVER_PORT = "5173";

const isDevServer = () =>
  isBrowser && window.location.port === DEV_SERVER_PORT;

function configuredApiUrl() {
  const raw = import.meta.env.VITE_API_URL;
  if (!raw) return null;
  try {
    const url = new URL(raw, isBrowser ? window.location.origin : "http://localhost:5173");
    if (isBrowser && LOOPBACK_HOSTS.includes(url.hostname) && !isDevServer()) {
      // The page is being served by the backend (LAN IP, 127.0.0.1, or a public
      // HTTPS tunnel), so the API is exactly the page origin. Copying host and
      // port matters: a tunnel URL has no :5000 and uses https.
      url.host = window.location.host;
      url.protocol = window.location.protocol;
    }
    return url;
  } catch {
    return null;
  }
}

function deriveServerUrl() {
  if (!isBrowser) return "http://localhost:5000";
  const configured = configuredApiUrl();
  if (configured) return configured.origin;
  // Vite dev server: the API runs on the backend port of the same host.
  if (isDevServer()) return `${window.location.protocol}//${window.location.hostname}:5000`;
  // Single-origin deployment: the backend serves this build. This covers the
  // LAN IP, 127.0.0.1 and Cloudflare Tunnel HTTPS URLs.
  return window.location.origin;
}

export const SERVER_URL = deriveServerUrl();
export const API_URL = `${SERVER_URL}/api`;
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || SERVER_URL;
export const isLocalhost = isBrowser
  ? LOOPBACK_HOSTS.includes(window.location.hostname)
  : true;
