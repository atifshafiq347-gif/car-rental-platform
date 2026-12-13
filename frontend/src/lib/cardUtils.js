/**
 * Client-side card helpers. These mirror the backend validator so most mistakes
 * are caught before a request is sent, while the server remains authoritative.
 */

export const CARD_BRANDS = {
  visa: { key: "visa", label: "Visa", lengths: [13, 16, 19], cvcLength: 3, pattern: /^4/, accent: "from-[#1a1f71] via-[#2b3a8f] to-[#0b1026]" },
  mastercard: { key: "mastercard", label: "Mastercard", lengths: [16], cvcLength: 3, pattern: /^(5[1-5]|2[2-7])/, accent: "from-[#2b1b0e] via-[#7a3f16] to-[#1c1108]" },
  amex: { key: "amex", label: "American Express", lengths: [15], cvcLength: 4, pattern: /^3[47]/, accent: "from-[#063b4f] via-[#0b7285] to-[#04222e]" },
  discover: { key: "discover", label: "Discover", lengths: [16, 19], cvcLength: 3, pattern: /^(6011|65|64[4-9])/, accent: "from-[#3f1d0d] via-[#b45309] to-[#1c0f06]" },
};

export const onlyDigits = (value) => String(value ?? "").replace(/\D+/g, "");

export function luhnCheck(number) {
  const digits = onlyDigits(number);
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
  const digits = onlyDigits(number);
  if (!digits) return null;
  for (const brand of Object.values(CARD_BRANDS)) {
    if (brand.pattern.test(digits)) return brand;
  }
  return null;
}

/** Groups digits in the same 4-4-4-4 (or 4-6-5 for Amex) pattern. */
export function formatCardNumber(value) {
  const digits = onlyDigits(value).slice(0, 19);
  const brand = detectBrand(digits);
  if (brand?.key === "amex") {
    const groups = [digits.slice(0, 4), digits.slice(4, 10), digits.slice(10, 15)].filter(Boolean);
    return groups.join(" ");
  }
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

export function formatExpiry(value) {
  let digits = onlyDigits(value).slice(0, 4);
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return digits;
}

export function parseExpiry(value) {
  const digits = onlyDigits(value);
  if (digits.length !== 4) return { month: NaN, year: NaN };
  return { month: Number(digits.slice(0, 2)), year: Number(`20${digits.slice(2)}`) };
}

export function maskCardNumber(number) {
  const digits = onlyDigits(number);
  if (!digits) return "•••• •••• •••• ••••";
  const brand = detectBrand(digits);
  if (brand?.key === "amex") {
    const padded = digits.padEnd(15, "•");
    return `${padded.slice(0, 4)} ${padded.slice(4, 10)} ${padded.slice(10, 15)}`;
  }
  const padded = digits.padEnd(16, "•");
  return padded.replace(/(.{4})/g, "$1 ").trim();
}

export function validateCardField(field, card = {}) {
  const digits = onlyDigits(card.number);
  const brand = detectBrand(digits);
  const name = String(card.name || "").trim();
  const expiry = String(card.expiry || "").trim();
  const cvc = onlyDigits(card.cvc);

  if (field === "number") {
    if (!digits) return "Enter your card number.";
    if (!brand) return "We accept Visa, Mastercard, American Express and Discover.";
    if (!brand.lengths.includes(digits.length)) {
      return `A ${brand.label} number has ${brand.lengths.join(" or ")} digits.`;
    }
    if (!luhnCheck(digits)) return "That card number doesn't look right. Check the digits.";
  }

  if (field === "name") {
    if (name.length < 2) return "Enter the name printed on the card.";
    if (!/^[a-zA-Z\u00C0-\u024F .'-]+$/.test(name)) return "Use letters and spaces only.";
  }

  if (field === "expiry") {
    const { month, year } = parseExpiry(expiry);
    if (onlyDigits(expiry).length !== 4) return "Use the MM/YY format.";
    if (!Number.isInteger(month) || month < 1 || month > 12) return "Month must be between 01 and 12.";
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (year < currentYear || (year === currentYear && month < currentMonth)) {
      return "This card has expired. Use a card with a future date.";
    }
    if (year > currentYear + 20) return "That expiry year is too far ahead.";
  }

  if (field === "cvc") {
    const expected = brand?.cvcLength || 3;
    if (!cvc) return "Enter the security code.";
    if (cvc.length !== expected) return `The security code is ${expected} digits.`;
  }

  if (field === "postalCode") {
    const postal = String(card.postalCode || "").trim();
    if (postal.length < 3) return "Enter your billing postal code.";
    if (postal.length > 10) return "That postal code is too long.";
  }

  return "";
}

export function validateCard(card = {}) {
  const fields = ["number", "name", "expiry", "cvc", "postalCode"];
  const errors = {};
  fields.forEach((field) => {
    const message = validateCardField(field, card);
    if (message) errors[field] = message;
  });
  return errors;
}

export function formatMoney(value, currency = "USD", options = {}) {
  const code = /^[A-Za-z]{3}$/.test(currency || "") ? currency.toUpperCase() : "USD";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: code,
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
      ...options,
    }).format(Number(value || 0));
  } catch {
    return `$${Number(value || 0).toFixed(2)}`;
  }
}

export const TEST_CARDS = [
  {
    number: "4242 4242 4242 4242",
    label: "Successful payment",
    tone: "emerald",
    description: "The charge is approved immediately.",
  },
  {
    number: "4000 0000 0000 0002",
    label: "Card declined",
    tone: "rose",
    description: "Generic decline from the issuing bank.",
  },
  {
    number: "4000 0000 0000 9995",
    label: "Insufficient funds",
    tone: "amber",
    description: "Not enough balance on the card.",
  },
  {
    number: "4000 0000 0000 0127",
    label: "Incorrect CVC",
    tone: "amber",
    description: "The security code is rejected.",
  },
  {
    number: "4000 0000 0000 0069",
    label: "Expired card",
    tone: "rose",
    description: "The card expiry date has passed.",
  },
  {
    number: "4000 0000 0000 0119",
    label: "Processing error",
    tone: "slate",
    description: "The processor fails temporarily.",
  },
];

export const SANDBOX_CARD = {
  number: "4242424242424242",
  name: "DriveEasy Customer",
  expiry: "12/34",
  cvc: "123",
  postalCode: "54000",
};

export function cardBrandIconKey(brandKey) {
  if (brandKey === "visa") return "visa";
  if (brandKey === "mastercard") return "mastercard";
  if (brandKey === "amex") return "amex";
  if (brandKey === "discover") return "discover";
  return null;
}
