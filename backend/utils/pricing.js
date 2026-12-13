/**
 * Server-side booking pricing.
 *
 * Prices, promo discounts and driver fees are always calculated here from the
 * database car price. The client can suggest a promo code, but it can never
 * supply an amount.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

export const PROMO_CODES = Object.freeze({
  DRIVE10: 0.1,
  WELCOME20: 0.2,
  SAVE15: 0.15,
  EASY5: 0.05,
});

export const roundMoney = (value) => Math.round(Number(value || 0) * 100) / 100;

export const driverFeePerDay = () =>
  Math.max(0, Number(process.env.DRIVER_FEE_PER_DAY || 15));

export const rentalDays = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return 0;
  }
  return Math.ceil((end.getTime() - start.getTime()) / DAY_MS);
};

export const normalizePromoCode = (value) => String(value || "").trim().toUpperCase();

/** Returns the discount rate for a promo code, or 0 for unknown codes. */
export const promoRate = (code) => PROMO_CODES[normalizePromoCode(code)] || 0;

export function pricingFor({ totalDays, pricePerDay, promoCode, bookingType }) {
  const days = Math.max(0, Number(totalDays) || 0);
  const daily = Math.max(0, Number(pricePerDay) || 0);
  const subtotal = roundMoney(days * daily);
  const discountRate = promoRate(promoCode);
  const discountAmount = roundMoney(subtotal * discountRate);
  const driverFee =
    bookingType === "with_driver" ? roundMoney(days * driverFeePerDay()) : 0;
  const totalPrice = roundMoney(subtotal - discountAmount + driverFee);
  return { subtotal, discountRate, discountAmount, driverFee, totalPrice };
}
