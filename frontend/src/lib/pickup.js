/**
 * Pickup QR payload helpers.
 *
 * The customer's QR encodes JSON:
 *   { type: "driveeasy-pickup", bookingId: "...", code: "123456" }
 * Drivers may also scan a plain 6-digit code. The server still verifies the
 * code - the QR is only a convenient carrier, never proof by itself.
 */

export const PICKUP_QR_TYPE = "driveeasy-pickup";

export function buildPickupPayload({ bookingId, code }) {
  return JSON.stringify({ type: PICKUP_QR_TYPE, bookingId: String(bookingId || ""), code: String(code || "") });
}

export function parsePickupPayload(raw) {
  const text = String(raw || "").trim();
  if (!text) return null;

  let parsedJson;
  try {
    parsedJson = JSON.parse(text);
  } catch {
    parsedJson = null;
  }

  if (parsedJson && typeof parsedJson === "object") {
    // Only our own pickup payload is trusted; other JSON QR codes are not.
    if (parsedJson.type === PICKUP_QR_TYPE && /^\d{6}$/.test(String(parsedJson.code || ""))) {
      return { code: String(parsedJson.code), bookingId: parsedJson.bookingId ? String(parsedJson.bookingId) : null };
    }
    return null;
  }

  const match = text.match(/(?:^|\D)(\d{6})(?:\D|$)/);
  if (match) return { code: match[1], bookingId: null };
  return null;
}
