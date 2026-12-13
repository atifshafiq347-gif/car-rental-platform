/**
 * Password policy shared by registration, password change and password reset.
 *
 * bcrypt only hashes the first 72 bytes of input, so longer passwords must be
 * rejected instead of silently truncated (two different long passwords would
 * otherwise be equivalent).
 */

const MIN_LENGTH = 8;
const MAX_BYTES = 72;

// Small blocklist of passwords that are cracked instantly. The list is kept
// short on purpose: the goal is to stop the obvious cases without pretending
// to replace a real breached-password service.
const COMMON_PASSWORDS = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "password1",
  "password123",
  "qwerty123",
  "qwertyuiop",
  "iloveyou",
  "admin123",
  "welcome1",
  "welcome123",
  "abc12345",
  "letmein1",
  "monkey123",
  "dragon123",
  "sunshine1",
  "princess1",
  "football1",
  "baseball1",
  "passw0rd",
  "carrental",
  "driveeasy",
]);

const SEQUENCES = ["12345678", "87654321", "abcdefgh", "qwertyui"];

export function validatePassword(password, { email = "", name = "" } = {}) {
  if (typeof password !== "string" || !password) {
    return { ok: false, message: "Password is required." };
  }

  if (password.length < MIN_LENGTH) {
    return { ok: false, message: `Password must be at least ${MIN_LENGTH} characters long.` };
  }

  if (Buffer.byteLength(password, "utf8") > MAX_BYTES) {
    return { ok: false, message: "Password is too long. Use 72 bytes (characters) or fewer." };
  }

  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) {
    return { ok: false, message: "This password is too common. Choose a stronger one." };
  }

  if (SEQUENCES.some((sequence) => lower.includes(sequence))) {
    return { ok: false, message: "Avoid simple sequences like 12345678 or qwerty. Choose a stronger password." };
  }

  const localPart = String(email).split("@")[0]?.toLowerCase();
  if (localPart && localPart.length >= 3 && lower.includes(localPart)) {
    return { ok: false, message: "Password must not contain your email address." };
  }

  const namePart = String(name).trim().toLowerCase().replace(/\s+/g, "");
  if (namePart.length >= 3 && lower.includes(namePart)) {
    return { ok: false, message: "Password must not contain your name." };
  }

  return { ok: true };
}

export { MIN_LENGTH as PASSWORD_MIN_LENGTH, MAX_BYTES as PASSWORD_MAX_BYTES };
