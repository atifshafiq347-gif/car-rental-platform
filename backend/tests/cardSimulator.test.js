import assert from "node:assert/strict";
import test from "node:test";

import {
  detectBrand,
  getOutcome,
  luhnCheck,
  maskCard,
  validateCard,
} from "../utils/cardSimulator.js";

const validCard = {
  number: "4242424242424242",
  name: "Ayesha Khan",
  expiry: "12/34",
  cvc: "123",
  postalCode: "54000",
};

test("Luhn check accepts valid numbers and rejects tampered ones", () => {
  assert.equal(luhnCheck("4242424242424242"), true);
  assert.equal(luhnCheck("4242424242424241"), false);
  assert.equal(luhnCheck(""), false);
});

test("brand detection recognises the supported networks", () => {
  assert.equal(detectBrand("4242424242424242").key, "visa");
  assert.equal(detectBrand("5555555555554444").key, "mastercard");
  assert.equal(detectBrand("378282246310005").key, "amex");
  assert.equal(detectBrand("9999999999999999"), null);
});

test("a well-formed card passes validation", () => {
  assert.equal(validateCard(validCard), null);
});

test("validation returns the first actionable field error", () => {
  assert.equal(validateCard({ ...validCard, number: "" }).code, "empty_number");
  assert.equal(validateCard({ ...validCard, number: "1234" }).code, "card_not_supported");
  assert.equal(validateCard({ ...validCard, number: "4242424242424241" }).code, "invalid_number");
  assert.equal(validateCard({ ...validCard, name: "" }).code, "invalid_name");
  assert.equal(validateCard({ ...validCard, expiry: "13/34" }).code, "invalid_expiry_month");
  assert.equal(validateCard({ ...validCard, expiry: "12/20" }).code, "expired_card");
  assert.equal(validateCard({ ...validCard, cvc: "12" }).code, "invalid_cvc");
  assert.equal(validateCard({ ...validCard, postalCode: "" }).code, "invalid_postal_code");
});

test("test cards produce the documented outcomes", () => {
  assert.equal(getOutcome({ number: "4242424242424242" }).status, "succeeded");
  assert.equal(getOutcome({ number: "4000000000000002" }).declineCode, "generic_decline");
  assert.equal(getOutcome({ number: "4000000000009995" }).declineCode, "insufficient_funds");
  assert.equal(getOutcome({ number: "4000000000000069" }).declineCode, "expired_card");
});

test("only the last four digits are ever exposed", () => {
  assert.equal(maskCard("4242 4242 4242 4242"), "4242");
});
