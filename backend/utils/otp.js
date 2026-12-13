import crypto from "node:crypto";
import nodemailer from "nodemailer";

const OTP_LENGTH = 6;

let smtpTransport = null;

function otpSecret() {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("OTP_SECRET (or JWT_SECRET) must be configured before issuing OTP codes.");
  }
  return secret;
}

export function generateOtpCode() {
  return String(crypto.randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
}

export function hashOtp(code) {
  return crypto.createHmac("sha256", otpSecret()).update(String(code)).digest("hex");
}

export function otpMatches(code, storedHash) {
  if (!code || !storedHash) return false;
  const expected = Buffer.from(storedHash, "hex");
  const received = Buffer.from(hashOtp(code), "hex");
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

/**
 * Accept only real E.164-style numbers (country code included). Phone numbers
 * are stored as contact information only; OTP delivery is email-only.
 */
export function normalizePhone(value) {
  if (typeof value !== "string") return null;
  const compact = value.replace(/[\s().-]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(compact)) return null;
  return compact;
}

export function isValidEmail(value) {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export function maskEmail(value) {
  if (!value || !value.includes("@")) return "";
  const [name, domain] = value.split("@");
  const visible = name.slice(0, Math.min(2, name.length));
  return `${visible}${"*".repeat(Math.max(2, name.length - visible.length))}@${domain}`;
}

export function maskPhone(value) {
  if (!value) return "";
  const digits = value.replace(/\D/g, "");
  if (digits.length <= 4) return value;
  return `${value.startsWith("+") ? "+" : ""}${"*".repeat(Math.max(2, digits.length - 4))}${digits.slice(-4)}`;
}

/**
 * Gmail SMTP is the only OTP provider. Credentials must be a real Gmail
 * address and a Google App Password (16 characters, spaces are ignored).
 */
export function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function mailFrom() {
  return process.env.MAIL_FROM || `DriveEasy <${process.env.SMTP_USER}>`;
}

function smtpPassword() {
  return String(process.env.SMTP_PASS || "").replace(/\s+/g, "");
}

function emailHtml({ code, purpose, name }) {
  const action =
    purpose === "register"
      ? "verify your email address"
      : purpose === "reset"
        ? "reset your password"
        : "finish signing in";
  return `
  <div style="margin:0;padding:32px 16px;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;color:#0f172a">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:20px;padding:32px;border:1px solid #e2e8f0">
      <p style="margin:0 0 8px;font-size:13px;letter-spacing:.18em;text-transform:uppercase;color:#1d4ed8;font-weight:700">DriveEasy</p>
      <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25">Your verification code</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#475569">
        ${name ? `Hi ${name}, ` : ""}use the code below to ${action}. It expires in 10 minutes.
      </p>
      <div style="margin:0 0 24px;padding:18px;border-radius:14px;background:#eff6ff;border:1px solid #bfdbfe;text-align:center">
        <span style="font-size:34px;font-weight:800;letter-spacing:10px;color:#1e3a8a">${code}</span>
      </div>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b">
        If you did not request this code, you can safely ignore this email. Never share this code with anyone.
      </p>
    </div>
  </div>`;
}

function getSmtpTransport() {
  if (smtpTransport) return smtpTransport;
  const port = Number(process.env.SMTP_PORT || 587);
  smtpTransport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: smtpPassword(),
    },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
  return smtpTransport;
}

export async function verifySmtpConnection() {
  if (!isEmailConfigured()) {
    return { ok: false, reason: "SMTP_HOST, SMTP_USER and SMTP_PASS are required." };
  }
  try {
    await getSmtpTransport().verify();
    return { ok: true };
  } catch (error) {
    smtpTransport = null;
    return { ok: false, reason: error.message || "SMTP_VERIFY_FAILED" };
  }
}

async function sendEmail({ to, code, purpose, name }) {
  if (!isEmailConfigured()) {
    return { ok: false, reason: "SMTP_NOT_CONFIGURED" };
  }

  const subject =
    purpose === "register"
      ? `${code} is your DriveEasy verification code`
      : purpose === "reset"
        ? `${code} is your DriveEasy password reset code`
        : `${code} is your DriveEasy login code`;

  try {
    await getSmtpTransport().sendMail({
      from: mailFrom(),
      to,
      subject,
      text: `Your DriveEasy verification code is ${code}. It expires in 10 minutes. Never share this code.`,
      html: emailHtml({ code, purpose, name }),
    });
    return { ok: true, provider: "gmail-smtp" };
  } catch (error) {
    console.error(`[OTP] Gmail SMTP delivery failed for ${to}: ${error.message}`);
    // Drop the cached transport so the next attempt rebuilds it (useful after
    // credential or configuration changes without a server restart).
    smtpTransport = null;
    return { ok: false, reason: error.message || "EMAIL_SEND_FAILED" };
  }
}

/**
 * Sends the code by Gmail SMTP only. SMS/Twilio and development mock codes have
 * been removed, so a real email delivery is always required.
 */
export async function deliverOtp({ email, code, purpose, name }) {
  const emailResult = await sendEmail({ to: email, code, purpose, name });

  const channels = [];
  if (emailResult.ok) channels.push("email");

  const failures = [];
  if (!emailResult.ok) failures.push({ channel: "email", reason: emailResult.reason });

  return {
    channels,
    failures,
    emailConfigured: isEmailConfigured(),
  };
}
