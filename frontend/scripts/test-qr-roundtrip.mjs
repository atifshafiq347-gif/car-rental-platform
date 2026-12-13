/**
 * QR pickup round-trip test: generate the customer's QR exactly like the UI,
 * decode the PNG with jsQR exactly like the camera scanner, then parse it.
 *
 * Usage (frontend/): node scripts/test-qr-roundtrip.mjs
 */
import assert from "node:assert/strict";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { buildPickupPayload, parsePickupPayload } from "../src/lib/pickup.js";

let passed = 0;
let failed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

const bookingId = "64b7f0c2a1b2c3d4e5f60718";
const payload = buildPickupPayload({ bookingId, code: "482913" });
const pngBuffer = await QRCode.toBuffer(payload, { width: 360, margin: 2 });
const png = PNG.sync.read(pngBuffer);
const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);

check("Generated pickup QR decodes with jsQR", () => {
  assert.ok(decoded?.data, "jsQR returned no data");
  assert.equal(decoded.data, payload);
});

check("Decoded payload yields the pickup code and booking", () => {
  const parsed = parsePickupPayload(decoded.data);
  assert.equal(parsed.code, "482913");
  assert.equal(parsed.bookingId, bookingId);
});

check("Plain 6-digit code is accepted", () => {
  assert.equal(parsePickupPayload("123456").code, "123456");
});

check("Text containing a code is accepted", () => {
  assert.equal(parsePickupPayload("Pickup code: 654321").code, "654321");
});

check("Unrelated QR text is rejected", () => {
  assert.equal(parsePickupPayload("https://example.com"), null);
});

check("Short numbers are rejected", () => {
  assert.equal(parsePickupPayload("12345"), null);
});

check("Foreign JSON QR payloads are rejected", () => {
  assert.equal(parsePickupPayload(JSON.stringify({ type: "other", code: "123456" })), null);
});

console.log(`\n${passed} passed, ${failed} failed`);
