import assert from "node:assert/strict";
import test from "node:test";

import { pricingFor, promoRate, rentalDays } from "../utils/pricing.js";

test("self-drive pricing multiplies days by the daily price", () => {
  const pricing = pricingFor({ totalDays: 3, pricePerDay: 50, bookingType: "self_drive" });
  assert.equal(pricing.subtotal, 150);
  assert.equal(pricing.driverFee, 0);
  assert.equal(pricing.discountAmount, 0);
  assert.equal(pricing.totalPrice, 150);
});

test("with-driver pricing adds the per-day driver fee", () => {
  process.env.DRIVER_FEE_PER_DAY = "15";
  const pricing = pricingFor({ totalDays: 2, pricePerDay: 100, bookingType: "with_driver" });
  assert.equal(pricing.driverFee, 30);
  assert.equal(pricing.totalPrice, 230);
});

test("promo codes discount the rental subtotal but not the driver fee", () => {
  process.env.DRIVER_FEE_PER_DAY = "10";
  const pricing = pricingFor({
    totalDays: 2,
    pricePerDay: 100,
    promoCode: "DRIVE10",
    bookingType: "with_driver",
  });
  assert.equal(pricing.subtotal, 200);
  assert.equal(pricing.discountAmount, 20);
  assert.equal(pricing.driverFee, 20);
  assert.equal(pricing.totalPrice, 200);
});

test("unknown promo codes never produce a discount", () => {
  assert.equal(promoRate("NOT-A-CODE"), 0);
  const pricing = pricingFor({ totalDays: 1, pricePerDay: 80, promoCode: "NOT-A-CODE" });
  assert.equal(pricing.discountAmount, 0);
  assert.equal(pricing.totalPrice, 80);
});

test("pricing is rounded to two decimals and rejects negative inputs", () => {
  const pricing = pricingFor({ totalDays: 3, pricePerDay: 33.333, bookingType: "self_drive" });
  assert.equal(pricing.subtotal, 100);
  assert.equal(pricing.totalPrice, 100);

  const negative = pricingFor({ totalDays: -2, pricePerDay: -50, bookingType: "with_driver" });
  assert.equal(negative.subtotal, 0);
  assert.equal(negative.driverFee, 0);
  assert.equal(negative.totalPrice, 0);
});

test("rentalDays rounds partial days up and rejects invalid ranges", () => {
  const start = new Date("2026-01-01T10:00:00Z");
  assert.equal(rentalDays(start, new Date("2026-01-02T10:00:00Z")), 1);
  assert.equal(rentalDays(start, new Date("2026-01-02T11:00:00Z")), 2);
  assert.equal(rentalDays(start, start), 0);
  assert.equal(rentalDays(new Date("2026-01-03"), start), 0);
  assert.equal(rentalDays("not-a-date", start), 0);
});
