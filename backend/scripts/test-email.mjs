import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { deliverOtp, isEmailConfigured, verifySmtpConnection } from "../utils/otp.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const to = (process.env.TEST_EMAIL || process.env.SMTP_USER || "").trim();

const run = async () => {
  if (!isEmailConfigured()) {
    throw new Error("SMTP_HOST, SMTP_USER and SMTP_PASS must be set in backend/.env.");
  }
  if (!to) throw new Error("Set TEST_EMAIL or SMTP_USER.");

  console.log(`Verifying Gmail SMTP login as ${process.env.SMTP_USER}...`);
  const verified = await verifySmtpConnection();
  if (!verified.ok) throw new Error(`SMTP verify failed: ${verified.reason}`);
  console.log("SMTP login OK.");

  console.log(`Sending a test code to ${to}...`);
  const result = await deliverOtp({
    email: to,
    code: "123456",
    purpose: "login",
    name: "SMTP Test",
  });

  if (!result.channels.includes("email")) {
    throw new Error(`Delivery failed: ${JSON.stringify(result.failures)}`);
  }
  console.log("Test email sent successfully. Check the inbox and spam folder.");
};

run().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
