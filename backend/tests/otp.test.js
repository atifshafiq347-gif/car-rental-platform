import assert from "node:assert/strict";
import test from "node:test";

process.env.OTP_SECRET = "unit-test-otp-secret";

import {
  generateOtpCode,
  hashOtp,
  isValidEmail,
  maskEmail,
  maskPhone,
  normalizePhone,
  otpMatches,
} from "../utils/otp.js";

test("generated OTP codes are always six digits", () => {
  for (let index = 0; index < 200; index += 1) {
    assert.match(generateOtpCode(), /^\d{6}$/);
  }
});

test("OTP hashes are deterministic and code-specific", () => {
  const hash = hashOtp("123456");
  assert.equal(hash, hashOtp("123456"));
  assert.notEqual(hash, hashOtp("123457"));
  assert.match(hash, /^[a-f0-9]{64}$/);
});

test("otpMatches accepts only the correct code", () => {
  const hash = hashOtp("654321");
  assert.equal(otpMatches("654321", hash), true);
  assert.equal(otpMatches("123456", hash), false);
  assert.equal(otpMatches("", hash), false);
  assert.equal(otpMatches("654321", ""), false);
});

test("phone normalization accepts E.164 and rejects ambiguous input", () => {
  assert.equal(normalizePhone("+92 300 1234567"), "+923001234567");
  assert.equal(normalizePhone("03001234567"), null);
  assert.equal(normalizePhone("abc"), null);
  assert.equal(normalizePhone(12345), null);
});

test("email validation and masking", () => {
  assert.equal(isValidEmail("rider@example.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidEmail("a@b"), false);
  assert.equal(maskEmail("ayesha@example.com"), "ay****@example.com");
  assert.equal(maskPhone("+923001234567"), "+********4567");
});
