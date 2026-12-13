/**
 * Returns an absolute http(s) URL, or null when the value is missing or uses a
 * dangerous scheme (javascript:, data:, vbscript:, ...). Use before putting
 * server-provided values into href/src attributes.
 */
export function safeExternalUrl(value) {
  if (value === null || value === undefined) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  try {
    const base = typeof window !== "undefined" ? window.location.origin : "https://localhost";
    const url = new URL(raw, base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Same-origin path only; anything else falls back to "/". */
export function safeInternalPath(value, fallback = "/") {
  try {
    const base = typeof window !== "undefined" ? window.location.origin : "https://localhost";
    const url = new URL(String(value || ""), base);
    if (url.origin !== new URL(base).origin) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
