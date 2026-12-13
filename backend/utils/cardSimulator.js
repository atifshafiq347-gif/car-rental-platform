/**
 * Deterministic card sandbox used by the DriveEasy demo checkout.
 *
 * It behaves like a real card processor for validation and error handling, but
 * never talks to a card network and never stores a full card number. Card
 * numbers follow the same test-card semantics Stripe documents so the flow can
 * be exercised end to end without live credentials.
 */

const BRANDS = {
  visa: { label: "Visa", lengths: [13, 16, 19], cvcLength: 3, pattern: /^4/ },
  mastercard: { label: "Mastercard", lengths: [16], cvcLength: 3, pattern: /^(5[1-5]|2[2-7])/ },
  amex: { label: "American Express", lengths: [15], cvcLength: 4, pattern: /^3[47]/ },
  discover: { label: "Discover", lengths: [16, 19], cvcLength: 3, pattern: /^(6011|65|64[4-9])/ },
};

export const CARD_BRANDS = BRANDS;

const DECLINES = {
  "4000000000000002": {
    code: "card_declined",
    declineCode: "generic_decline",
    message: "Your card was declined. Please try a different payment method.",
  },
  "4000000000009995": {
    code: "card_declined",
    declineCode: "insufficient_funds",
    message: "Your card has insufficient funds. Try another card or top up your balance.",
  },
  "4000000000000069": {
    code: "expired_card",
    declineCode: "expired_card",
    message: "Your card has expired. Use a card with a valid expiry date.",
  },
  "4000000000000127": {
    code: "incorrect_cvc",
    declineCode: "incorrect_cvc",
    message: "Your card's security code is incorrect. Check the CVC and try again.",
  },
  "4000000000000119": {
    code: "processing_error",
    declineCode: "processing_error",
    message: "An error occurred while processing your card. Please try again in a moment.",
  },
  "4000000000000101": {
    code: "incorrect_number",
    declineCode: "incorrect_number",
    message: "Your card number is incorrect. Check the number and try again.",
  },
  "4000000000003220": {
    code: "authentication_required",
    declineCode: "authentication_required",
    message: "Your bank requires 3-D Secure authentication, which is unavailable in sandbox mode. Try another card.",
  },
  "4100000000000019": {
    code: "card_declined",
    declineCode: "do_not_honor",
    message: "Your bank declined this payment. Contact your bank or try another card.",
  },
};

const WARN_CARDS = new Set(["4000000000000077"]);

export const TEST_CARDS = [
  {
    number: "4242 4242 4242 4242",
    label: "Successful payment",
    outcome: "success",
    brand: "visa",
  },
  {
    number: "4000 0000 0000 0002",
    label: "Generic decline",
    outcome: "decline",
    brand: "visa",
  },
  {
    number: "4000 0000 0000 9995",
    label: "Insufficient funds",
    outcome: "decline",
    brand: "visa",
  },
  {
    number: "4000 0000 0000 0069",
    label: "Expired card",
    outcome: "expired",
    brand: "visa",
  },
  {
    number: "4000 0000 0000 0127",
    label: "Incorrect CVC",
    outcome: "decline",
    brand: "visa",
  },
  {
    number: "4000 0000 0000 0119",
    label: "Processing error",
    outcome: "decline",
    brand: "visa",
  },
  {
    number: "4000 0000 0000 3220",
    label: "3-D Secure required",
    outcome: "decline",
    brand: "visa",
  },
];

export const digitsOnly = (value) => String(value ?? "").replace(/\D+/g, "");

/** Luhn checksum — the same check real issuers use. */
export function luhnCheck(number) {
  const digits = digitsOnly(number);
  if (digits.length < 12 || digits.length > 19) return false;

  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

export function detectBrand(number) {
  const digits = digitsOnly(number);
  for (const [key, brand] of Object.entries(BRANDS)) {
    if (brand.pattern.test(digits)) {
      return { key, ...brand };
    }
  }
  return null;
}

/**
 * Validates the card the same way a hosted checkout would before it reaches
 * the processor. Returns a field-level error object or `null` when valid.
 */
export function validateCard(card = {}) {
  const number = digitsOnly(card.number);
  const brand = detectBrand(number);
  const name = String(card.name ?? "").trim();
  const [monthRaw, yearRaw] = String(card.expiry ?? "").split("/");
  const month = Number(String(card.expMonth ?? monthRaw).trim());
  const yearInput = String(card.expYear ?? yearRaw ?? "").trim();
  const year = Number(yearInput.length === 2 ? `20${yearInput}` : yearInput);
  const cvc = digitsOnly(card.cvc);
  const postalCode = String(card.postalCode ?? "").trim();

  if (!number) {
    return { field: "number", code: "empty_number", message: "Enter your card number." };
  }
  if (!brand) {
    return {
      field: "number",
      code: "card_not_supported",
      message: "This card type isn't supported. Use Visa, Mastercard, American Express or Discover.",
    };
  }
  if (!brand.lengths.includes(number.length)) {
    return {
      field: "number",
      code: "invalid_number",
      message: `A ${brand.label} number has ${brand.lengths.join(" or ")} digits. Check what you entered.`,
    };
  }
  if (!luhnCheck(number)) {
    return {
      field: "number",
      code: "invalid_number",
      message: "That card number doesn't look right. Check the digits and try again.",
    };
  }
  if (name.length < 2) {
    return { field: "name", code: "invalid_name", message: "Enter the name printed on the card." };
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { field: "expiry", code: "invalid_expiry_month", message: "Expiry month must be between 01 and 12." };
  }
  if (!Number.isInteger(year) || yearInput.length < 2) {
    return { field: "expiry", code: "invalid_expiry_year", message: "Enter a valid expiry year, for example 12/30." };
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return { field: "expiry", code: "expired_card", message: "This card has expired. Use a card with a future expiry date." };
  }
  if (year > currentYear + 20) {
    return { field: "expiry", code: "invalid_expiry_year", message: "That expiry year is too far in the future." };
  }
  if (cvc.length !== brand.cvcLength) {
    return {
      field: "cvc",
      code: "invalid_cvc",
      message: `${brand.label} security codes have ${brand.cvcLength} digits.`,
    };
  }
  if (postalCode.length < 3 || postalCode.length > 10) {
    return { field: "postalCode", code: "invalid_postal_code", message: "Enter a valid billing postal code." };
  }

  return null;
}

/** Returns the simulated processor outcome for a validated card. */
export function getOutcome(card) {
  const number = digitsOnly(card.number);
  const brand = detectBrand(number);

  if (DECLINES[number]) {
    return { status: "declined", ...DECLINES[number] };
  }

  return {
    status: "succeeded",
    warning: WARN_CARDS.has(number)
      ? "Sandbox card: this test card triggers a successful charge with a warning."
      : undefined,
    brand: brand?.key || "unknown",
  };
}

export function maskCard(number) {
  return digitsOnly(number).slice(-4);
}
