import assert from "node:assert/strict";
import test from "node:test";

import {
  PICKUP_QR_TYPE,
  buildPickupPayload,
  parsePickupPayload,
} from "../src/lib/pickup.js";
import { formatDate, formatMoney, initials } from "../src/lib/format.js";

test("pickup QR payload round-trips", () => {
  const raw = buildPickupPayload({ bookingId: "abc123", code: "123456" });
  const parsed = JSON.parse(raw);
  assert.equal(parsed.type, PICKUP_QR_TYPE);
  assert.deepEqual(parsePickupPayload(raw), { code: "123456", bookingId: "abc123" });
});

test("plain and embedded six-digit codes are accepted", () => {
  assert.deepEqual(parsePickupPayload("123456"), { code: "123456", bookingId: null });
  assert.deepEqual(parsePickupPayload("Pickup code: 654321"), { code: "654321", bookingId: null });
});

test("foreign or malformed QR payloads are rejected", () => {
  assert.equal(parsePickupPayload(""), null);
  assert.equal(parsePickupPayload("hello"), null);
  assert.equal(parsePickupPayload("12345"), null);
  assert.equal(parsePickupPayload(JSON.stringify({ type: "other", code: "123456" })), null);
  assert.equal(parsePickupPayload(JSON.stringify({ type: PICKUP_QR_TYPE, code: "12" })), null);
});

test("money and date formatting never throw on bad input", () => {
  assert.match(formatMoney(1234, "USD"), /1,234/);
  assert.match(formatMoney(1234, "PKR"), /1,234/);
  assert.equal(typeof formatMoney(null), "string");
  assert.equal(formatDate("not-a-date"), "—");
  assert.equal(formatDate(null), "—");
  assert.equal(initials("Ayesha Khan"), "AK");
  assert.equal(initials(null, "rider@example.com"), "R");
});
